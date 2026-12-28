import { listSource } from '../utils/listSource.ts';
import { actionsOf, interactionAttrs } from '../utils/interactions.ts';
import { isContainer, isText, type Project, type Page, type ElementNode } from '../types/editor.ts';
import { pageNodes } from '../utils/projects.ts';
import { stylesheet } from './styles.ts';

export type Options = {
  format: 'html' | 'react';
  compact: boolean;
  lang: 'ru' | 'en';
  layer?: ElementNode;
  siteId?: string;
};
export type Sources = {
  visitor: string;
  choices: string;
  calendar: string;
  calendarCSS: string;
  motion: string;
  staticJS: string;
  listCSS: string;
  bindings: string;
  fonts: string;
};

function escape(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function filename(p: Project, q: Page) {
  if (q.id === p.home) return 'index.html';
  return q.path === '/404' ? '404.html' : q.path.slice(1) + '/index.html';
}

export function generate(p: Project, options: Options, sources: Sources) {
  const { compact, lang, layer } = options;
  const react = options.format === 'react';
  const site = /^[a-f0-9]{32}$/.test(options.siteId ?? '') ? options.siteId! : '';
  const files: Record<string, string> = {};
  const assets = new Map<string, string>();
  const prefix = react ? 'public/' : '';
  const pages = layer ? [p.pages.find((q) => q.id === p.home)!] : p.pages;
  const nl = compact ? '' : '\n';
  const indent = (level: number) => (compact ? '' : '  '.repeat(level));
  const text = (value: string) => (react ? '{' + JSON.stringify(value) + '}' : escape(value));
  let live = false,
    lists = false,
    interactive = false;
  function asset(src: string) {
    // Don't request arbitrary user-controlled paths when assembling an archive.
    const demo = /^\/images\/(alps|lake|peak|coast|trail)\.jpg$/.exec(src);
    const embedded =
      /^data:(?:image\/(png|jpeg|webp|gif)|font\/(woff2?|ttf|otf));base64,[A-Za-z0-9+/=]+$/i.exec(src);
    if (!demo && !embedded) return src;
    if (!assets.has(src))
      assets.set(
        src,
        demo
          ? 'media/' + demo[1] + '.jpg'
          : 'media/upload-' + assets.size + '.' + (embedded![1] || embedded![2]),
      );
    return assets.get(src)!;
  }
  const css = stylesheet(p, compact, asset);
  function rich(n: ElementNode) {
    const value = n.textContent ?? '';
    if (!n.marks?.length) return text(value);
    const stops = Array.from(new Set([0, value.length, ...n.marks.flatMap((m) => [m.start, m.end])])).sort(
      (a, b) => a - b,
    );
    return stops
      .slice(1)
      .map((end, i) => {
        const start = stops[i];
        const marks = n.marks!.filter((m) => m.start <= start && m.end >= end);
        const content = text(value.slice(start, end));
        if (!marks.length) return content;
        const name = 'mark-' + n.id + '-' + i;
        css.rule(1440, '.' + name, Object.assign({}, ...marks.map((m) => m.styles)));
        return `<span ${react ? 'className' : 'class'}="${name}">${content}</span>`;
      })
      .join('');
  }
  for (const [index, q] of pages.entries()) {
    const file = filename(p, q);
    const root = '../'.repeat(file.split('/').length - 1);
    const component = layer ? 'Component' : 'Page' + (index + 1);
    const bindings = new Set<string>();
    let boundImages = false,
      withEvents = false;
    function render(n: ElementNode, depth: number, scope?: 'form' | 'record'): string {
      if (n.isHidden) return '';
      css.add(n);
      const { tag, attributes: a, binding: b } = n;
      const pad = indent(depth);
      if (!scope && b && 'table' in b) {
        live = true;
        const source = `site="${site}" table="${b.table}"`;
        if (b.kind === 'form' && isContainer(n)) {
          bindings.add('LiveForm');
          const body = render(n, depth + 1, 'form');
          return react
            ? `${pad}<LiveForm ${source}>${nl}${body}${nl}${pad}</LiveForm>`
            : `${pad}<form novalidate data-table="${b.table}">${nl}${body}${nl}${pad}  <span role="status"></span>${nl}${pad}</form>`;
        }
        if (b.kind === 'list' || b.kind === 'record') {
          const { query, controls } = listSource(b);
          if (controls) lists = true;
          bindings.add('LiveData');
          const body = render(n, depth + 1, 'record');
          if (react)
            return `${pad}<LiveData ${source} query={${JSON.stringify(query)}} controls="${controls}">{(row) => (${nl}${body}${nl}${pad})}</LiveData>`;
          const tools =
            controls.includes('search') || controls.includes('order')
              ? '<div class="pk-list-tools"></div>'
              : '';
          const pager = controls.includes('page') ? '<div class="pk-list-pages"></div>' : '';
          return `${pad}${tools}<template data-table="${b.table}" data-query="${escape(query)}" data-controls="${controls}">${nl}${body}${nl}${pad}</template><span data-results aria-live="polite">${lang === 'ru' ? 'Загрузка…' : 'Loading…'}</span>${pager}`;
        }
      }
      const attrs: string[] = [];
      function attr(name: string, v?: string | boolean) {
        if (v === undefined || v === false) return;
        attrs.push(v === true ? name : name + '="' + escape(v) + '"');
      }
      attr(react ? 'className' : 'class', 'pk-' + n.id);
      const hooks = interactionAttrs(n, actionTargets.has(n.id));
      for (const [key, value] of Object.entries(hooks)) attr(key, value);
      if (hooks.role) attrs.push(react ? 'tabIndex={0}' : 'tabindex="0"');
      if (n.motion || n.action || n.startHidden) interactive = withEvents = true;
      const target =
        !n.action &&
        p.pages.find(
          (page) =>
            page.id === a.page ||
            (!a.page && a.href && (page.path === a.href || (a.href === '/' && page.id === p.home))),
        );
      const link = target
        ? layer
          ? target.id === p.home
            ? '/'
            : target.path
          : root + filename(p, target)
        : a.href;
      const field = scope === 'record' && (b?.kind === 'record' || b?.kind === 'field') ? b.field : '';
      const value = `String(row["${field}"] ?? "")`;
      if (field && !react) attr('data-field', field);
      if (tag === 'a' && !n.disabled && !n.action) {
        attr('href', link);
        if (link?.startsWith('http')) {
          attr('target', '_blank');
          attr('rel', 'noopener noreferrer');
        }
      }
      if (tag === 'img') {
        if (field && react) {
          boundImages = true;
          attrs.push(`src={imageSource(${value})}`);
        } else if (a.src) {
          const path = asset(a.src);
          attr('src', path === a.src ? path : root + path);
        }
        attr('alt', a.alt ?? '');
      }
      if (tag === 'button') {
        attr('type', scope === 'form' && !target && !n.action ? 'submit' : 'button');
        if (target && link) {
          if (react) attrs.push(`onClick={() => location.assign(${JSON.stringify(link)})}`);
          else attr('data-go', link);
        }
      }
      if (['button', 'input', 'textarea'].includes(tag)) attr('disabled', n.disabled);
      if (tag === 'input' || tag === 'textarea') {
        const input = scope === 'form' && b?.kind === 'input' ? b : null;
        attr('placeholder', a.placeholder);
        if (tag === 'textarea' && Number(a.rows) > 0) {
          if (react) attrs.push('rows={' + Number(a.rows) + '}');
          else attr('rows', String(Number(a.rows)));
        }
        if (input) {
          attr('data-column', input.field);
          attr('data-kind', input.type);
          attr('aria-label', input.field);
          attr('required', input.required);
          if (tag === 'input') {
            attr(
              'type',
              input.type === 'integer'
                ? 'number'
                : input.type === 'boolean' || input.type === 'date'
                  ? 'text'
                  : input.type,
            );
            if (input.type === 'date') attr('data-pk-date', '');
            if (input.type === 'number') attr('step', 'any');
            if (input.type === 'boolean') attr('pattern', 'true|false');
          }
        }
      }
      const start = `${pad}<${tag} ${attrs.join(' ')}`;
      if (tag === 'img' || tag === 'input') return start + ' />';
      let content = '';
      if (isText(n)) content = field && react ? '{' + value + '}' : rich(n);
      else if (n.children?.length) {
        const children = n.children.map((child) => render(child, depth + 1, scope)).filter(Boolean);
        content = nl + children.join(nl) + nl + pad;
      }
      return start + '>' + content + '</' + tag + '>';
    }

    const nodes = layer ? [layer] : pageNodes(p, q);
    const actionTargets = new Set<string>();
    function collectTargets(n: ElementNode) {
      if (n.isHidden) return;
      if (n.action && !n.disabled)
        for (const step of actionsOf(n)) if (step.target) actionTargets.add(step.target);
      n.children?.forEach(collectTargets);
    }
    nodes.forEach(collectTargets);
    const body = nodes
      .map((n) => render(n, react ? 3 : 2))
      .filter(Boolean)
      .join(nl);
    const fonts = (p.googleFonts ?? []).map(
      (font) =>
        `    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(font)}&amp;display=swap">`,
    );
    const result = [
      '<!doctype html>',
      `<html lang="${lang}">`,
      '  <head>',
      '    <meta charset="utf-8">',
      '    <meta name="viewport" content="width=device-width, initial-scale=1">',
      `    <title>${escape(layer?.name || q.title || q.name)}</title>`,
      `    <meta name="description" content="${escape(layer ? '' : q.description)}">`,
      ...fonts,
      `    <link rel="stylesheet" href="${react ? '/' : root}site.css">`,
      '  </head>',
      `  <body${!react && bindings.size ? ' data-site="' + site + '"' : ''}>`,
      ...(react
        ? [
            '    <div id="root"></div>',
            `    <script type="module" src="/src/${component}.main.tsx"></script>`,
          ]
        : [body, `    <script src="${root}site.js"></script>`]),
      '  </body>',
      '</html>',
      '',
    ];
    files[file] = compact ? result.map((s) => s.trim()).join('') : result.join('\n');
    if (react) {
      const imports = [];
      if (withEvents)
        imports.push(
          "import { useLayoutEffect, useRef } from 'react';",
          "import { bindInteractions } from './motion.js';",
        );
      const setup = withEvents
        ? '  const scope = useRef<HTMLDivElement>(null);\n  useLayoutEffect(() => bindInteractions(scope.current!), []);\n'
        : '';
      const open = withEvents ? '<div ref={scope} style={{ display: "contents" }}>' : '<>';
      const close = withEvents ? '</div>' : '</>';
      if (bindings.size) imports.push(`import { ${[...bindings].join(', ')} } from './Bindings';`);
      if (boundImages) imports.push("import { imageSource } from './visitor.js';");
      files['src/' + component + '.tsx'] = [
        ...imports,
        `export default function ${component}() {\n${setup}  return (\n    ${open}\n${body}\n    ${close}\n  );\n}\n`,
      ].join('\n');
      files['src/' + component + '.main.tsx'] =
        `import { createRoot } from 'react-dom/client';\nimport ${component} from './${component}';\n\ncreateRoot(document.getElementById('root')!).render(<${component} />);\n`;
    }
  }
  const fonts = p.fonts.map(
    (f) => `@font-face { font-family: "${f.family}"; src: url("${asset(f.src)}"); font-display: swap; }`,
  );
  files[prefix + 'site.css'] = css.finish([sources.fonts, ...fonts].join(nl));
  if (live) files[prefix + 'site.css'] += '\n' + sources.calendarCSS;
  if (lists) files[prefix + 'site.css'] += '\n' + sources.listCSS;
  if (interactive)
    files[prefix + 'site.css'] +=
      '\n[data-pk-hidden]{display:none!important}[data-pk-action]{cursor:pointer}@media(prefers-reduced-motion:no-preference){[data-pk-wait]{opacity:0!important}}';
  if (react) {
    if (interactive) files['src/motion.js'] = sources.motion;
    if (live) {
      files['src/calendar.js'] = sources.calendar;
      files['src/choices.js'] = sources.choices;
      files['src/visitor.js'] = sources.visitor;
      files['src/Bindings.tsx'] = sources.bindings;
    }
    files['package.json'] = JSON.stringify(
      {
        name: 'pk-site',
        private: true,
        type: 'module',
        scripts: { dev: 'vite', build: 'tsc --noEmit && vite build', preview: 'vite preview' },
        dependencies: { react: '^19.3.1', 'react-dom': '^19.3.1' },
        devDependencies: {
          '@types/react': '^19.3.0',
          '@types/react-dom': '^19.3.0',
          typescript: '~6.0.3',
          vite: '^8.3.6',
        },
      },
      null,
      2,
    );
    files['tsconfig.json'] = JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2023',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          jsx: 'react-jsx',
          allowJs: true,
          noUnusedLocals: true,
          skipLibCheck: true,
        },
        include: ['src'],
      },
      null,
      2,
    );
    const entries = pages.map((page) => filename(p, page));
    files['vite.config.js'] =
      `export default {\n  base: './',\n  build: { rollupOptions: { input: ${JSON.stringify(entries)} } },\n  server: { proxy: { '/api/': 'http://127.0.0.1:5050' } },\n};\n`;
  } else {
    const api = live
      ? sources.calendar.replace(/^export /gm, '') +
        '\n' +
        sources.choices.replace(/^export /gm, '') +
        '\n' +
        sources.visitor.replace(/^import .*$/m, '').replace(/^export /gm, '') +
        '\n' +
        sources.staticJS.replace(/^import .*$/gm, '')
      : '';
    const actions = interactive
      ? sources.motion.replace(/^export /gm, '') + '\nbindInteractions(document.body);\n'
      : '';
    files['site.js'] = `(() => {
  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-go]');
    if (button && !button.disabled) location.assign(button.dataset.go);
  });
${actions}${api}})();
`;
  }
  return { files, assets, live };
}
