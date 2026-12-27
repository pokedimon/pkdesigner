import type { ElementNode, Page, Project } from '../types/editor.ts';

export type Issue = { page: Page; node: ElementNode; message: string; data: boolean };

export function checkSite(
  project: Project,
  current: Page,
  layer: ElementNode | undefined,
  t: (en: string, ru: string) => string,
) {
  const issues: Issue[] = [];
  type Scope = { kind: 'form' | 'list'; fields: Set<string>; submit: boolean };
  function inspect(page: Page, node: ElementNode, parent?: Scope) {
    if (node.isHidden) return;
    const { tag, attributes: a, binding: b } = node;
    const report = (en: string, ru: string, data = false) =>
      issues.push({ page, node, message: t(en, ru), data });
    if ((tag === 'a' || tag === 'button') && a.page && !project.pages.some((q) => q.id === a.page))
      report('Linked page was deleted', 'Страница перехода удалена');
    if (tag === 'a' && !a.page && (!a.href || a.href === '#'))
      report('Choose a page or URL', 'Укажите страницу или URL');
    if (tag === 'img' && !a.src && b?.kind !== 'field' && b?.kind !== 'record')
      report('Missing image', 'Укажите источник изображения');
    if (parent && b && 'table' in b)
      report('Nested data source is ignored', 'Вложенная привязка будет пропущена', true);
    if (b?.kind === 'field' || b?.kind === 'input') {
      const field = b.kind === 'field';
      if (parent?.kind !== (field ? 'list' : 'form'))
        report(
          field ? 'Field outside a list' : 'Input outside a form',
          field ? 'Поле вне списка' : 'Поле вне формы',
          true,
        );
      else if (field || !node.disabled) {
        if (!field && parent.fields.has(b.field))
          report('Duplicate form field', 'Колонка указана дважды', true);
        parent.fields.add(b.field);
      }
    }
    if (parent?.kind === 'form' && tag === 'button' && !a.page && !node.disabled) parent.submit = true;
    const own: Scope | undefined =
      !parent && (b?.kind === 'form' || b?.kind === 'list')
        ? { kind: b.kind, fields: new Set(), submit: false }
        : undefined;
    node.children?.forEach((child) => inspect(page, child, own ?? parent));
    if (own && !own.fields.size) report('No linked fields', 'Нет связанных полей', true);
    if (own?.kind === 'form' && !own.submit) report('Add a submit button', 'Добавьте кнопку отправки', true);
  }
  if (layer) inspect(current, layer);
  else {
    for (const node of [...project.header, ...project.footer]) inspect(current, node);
    for (const page of project.pages) for (const node of page.nodes) inspect(page, node);
  }
  return issues;
}
