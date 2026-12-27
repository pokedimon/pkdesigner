import type { ElementNode, ElementStyles, State } from '../types/editor.ts';

// 0 stores base pseudo-states. Narrower artboards inherit from the nearest wider one.
export function cascade(widths: number[], width: number) {
  return widths
    .filter((w) => (width > 1440 ? w > 1440 && w <= width : w < 1440 && w >= width))
    .sort((a, b) => (width > 1440 ? a - b : b - a));
}
export function localStyles(n: ElementNode, width: number, state: State) {
  return width === 1440 && state === 'Default'
    ? n.styles
    : (n.variants?.[width === 1440 ? 0 : width]?.[state] ?? {});
}
export function resolve(n: ElementNode, widths: number[], width: number, state: State = 'Default') {
  const chain = [1440, ...cascade(widths, width)];
  const result: ElementStyles = {};
  for (const mode of state === 'Default' ? (['Default'] as const) : (['Default', state] as const))
    for (const w of chain) Object.assign(result, localStyles(n, w, mode));
  return result;
}
export function patch(n: ElementNode, width: number, state: State, values: ElementStyles): ElementNode {
  const local = localStyles(n, width, state);
  if (Object.entries(values).every(([k, v]) => local[k as keyof ElementStyles] === (v || undefined)))
    return n;
  const styles = { ...local, ...values };
  for (const k of Object.keys(styles) as (keyof ElementStyles)[]) if (!styles[k]) delete styles[k];
  if (width === 1440 && state === 'Default') return { ...n, styles };
  const key = width === 1440 ? 0 : width;
  return { ...n, variants: { ...n.variants, [key]: { ...n.variants?.[key], [state]: styles } } };
}
export function sides(value = '0px') {
  const [a, b = a, c = a, d = b] = value.trim().split(/\s+(?![^(]*\))/);
  return [a, b, c, d];
}
