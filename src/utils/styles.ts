import type { ElementNode, ElementStyles, State } from '../types/editor.ts';

export function localStyles(n: ElementNode, width: number, state: State) {
  return width === 1440 && state === 'Default'
    ? n.styles
    : (n.variants?.[width === 1440 ? 0 : width]?.[state] ?? {});
}
export function resolve(n: ElementNode, _widths: number[], _width: number, state: State = 'Default') {
  const chain = [1440];
  const result: ElementStyles = {};
  for (const mode of state === 'Default' ? (['Default'] as const) : (['Default', state] as const))
    for (const w of chain) Object.assign(result, localStyles(n, w, mode));
  return result;
}
export function patch(n: ElementNode, width: number, state: State, values: ElementStyles): ElementNode {
  const styles = { ...localStyles(n, width, state), ...values };
  for (const k of Object.keys(styles) as (keyof ElementStyles)[]) if (!styles[k]) delete styles[k];
  if (width === 1440 && state === 'Default') return { ...n, styles };
  const key = width === 1440 ? 0 : width;
  return { ...n, variants: { ...n.variants, [key]: { ...n.variants?.[key], [state]: styles } } };
}
export function sides(value = '0px') {
  const [a, b = a, c = a, d = b] = value.trim().split(/\s+(?![^(]*\))/);
  return [a, b, c, d];
}
