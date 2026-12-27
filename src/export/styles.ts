import { colorVariables } from '../utils/kit.ts';
import { states, type ElementNode, type ElementStyles, type Project, type State } from '../types/editor.ts';
import { localStyles, resolve } from '../utils/styles.ts';

const reset = [
  '* { box-sizing: border-box; margin: 0; padding: 0; border: 0 solid; }',
  'html { font: 13px/1.35 "Inter Variable", sans-serif; font-synthesis: none; }',
  'body { font-size: 16px; color: #152e26; overflow-wrap: anywhere; display: flow-root; }',
  'h1, h2, h3 { font: inherit; }',
  'h2 { font-size: 16px; font-weight: 620; }',
  'a { color: inherit; text-decoration: inherit; }',
  'button, input, textarea { font: inherit; color: inherit; letter-spacing: inherit; background: transparent; }',
  'button { cursor: pointer; }',
  'button:disabled { opacity: .38; cursor: default; }',
  'img { display: block; max-width: 100%; height: auto; }',
  'form[data-table], [data-results], #root { display: contents; }',
  '[role="status"]:empty { display: none; }',
];

const pseudo: Record<State, string> = {
  Default: '',
  Hover: ':hover',
  Focus: ':focus',
  Active: ':active',
  Disabled: ':disabled',
};

export function stylesheet(project: Project, compact: boolean, asset: (url: string) => string) {
  const nl = compact ? '' : '\n',
    space = compact ? '' : ' ';
  const rules = new Map<number, string[]>();
  const widths = [
    1440,
    ...project.widths.filter((w) => w < 1440).sort((a, b) => b - a),
    ...project.widths.filter((w) => w > 1440).sort((a, b) => a - b),
  ];
  const seen = new Set<string>();
  function rule(w: number, selector: string, values: ElementStyles) {
    const declarations: string[] = [];
    for (const [k, v] of Object.entries(values)) {
      const key = k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
      const value = v.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (original, _, raw) => {
        const path = asset(raw);
        return path === raw ? original : `url("${path}")`;
      });
      // Only emit a single CSS property, never an arbitrary rule from an imported project.
      if (/[{};]|\/\*/.test(value) || (typeof CSS !== 'undefined' && !CSS.supports(key, value))) continue;
      declarations.push(`${space}${space}${key}:${space}${value};`);
    }
    if (!declarations.length) return;
    if (!rules.has(w)) rules.set(w, []);
    rules.get(w)!.push(`${selector}${space}{${nl}${declarations.join(nl)}${nl}}`);
  }
  function add(n: ElementNode) {
    if (seen.has(n.id)) return;
    seen.add(n.id);
    for (const w of widths) {
      for (const state of states) {
        const values = { ...localStyles(n, w, state) };
        if (!Object.keys(values).length) continue;
        const full = resolve(n, project.widths, w, state);
        if (
          (full.display === 'inline' || (!full.display && ['a', 'span'].includes(n.tag))) &&
          (full.width || full.height)
        )
          values.display = 'inline-block';
        if (full.WebkitLineClamp)
          Object.assign(values, { display: '-webkit-box', WebkitBoxOrient: 'vertical', overflow: 'hidden' });
        rule(w, '.pk-' + n.id + pseudo[state], values);
      }
    }
  }
  function finish(fonts: string) {
    const css = [fonts, ...reset];
    const colors = Object.entries(colorVariables(project));
    if (colors.length) css.push(':root {' + colors.map(([k, v]) => k + ':' + v + ';').join(space) + '}');
    for (const w of widths) {
      const lines = rules.get(w);
      if (!lines) continue;
      const body = lines.join(nl);
      css.push(w === 1440 ? body : `@media (${w < 1440 ? 'max' : 'min'}-width: ${w}px) {${nl}${body}${nl}}`);
    }
    return css.filter(Boolean).join(nl) + nl;
  }
  return { add, rule, finish };
}
