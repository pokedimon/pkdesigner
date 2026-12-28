import { conditionsOf } from '../utils/listSource.ts';
import { actionsOf, targets } from '../utils/interactions.ts';
import { pageNodes } from '../utils/projects.ts';
import type { ElementNode, Page, Project } from '../types/editor.ts';

export type Issue = { page: Page; node: ElementNode; message: string; tab: 'data' | 'design' | 'events' };

export function checkSite(
  project: Project,
  current: Page,
  layer: ElementNode | undefined,
  t: (en: string, ru: string) => string,
) {
  const issues: Issue[] = [];
  const available = new Map<string, Map<string, ElementNode>>();
  function target(page: Page, id: string) {
    if (!available.has(page.id))
      available.set(
        page.id,
        new Map(targets(layer ? [layer] : pageNodes(project, page)).map((v) => [v.id, v.node])),
      );
    return available.get(page.id)!.get(id);
  }
  type Scope = { kind: 'form' | 'list'; fields: Set<string>; submit: boolean };
  function inspect(page: Page, node: ElementNode, parent?: Scope, shared = false) {
    if (node.isHidden) return;
    const { tag, attributes: a, binding: b } = node;
    const report = (en: string, ru: string, tab: Issue['tab'] = 'design', location = page) =>
      issues.push({ page: location, node, message: t(en, ru), tab });
    if (node.action && !node.disabled) {
      const actions = actionsOf(node);
      for (const [index, step] of actions.entries()) {
        const prefix = actions.length > 1 ? t('Step ', 'Шаг ') + (index + 1) + ' · ' : '';
        for (const location of shared ? project.pages : [page]) {
          const linked = target(location, step.target);
          if (!linked) {
            report(
              prefix + 'Action target is missing or hidden',
              prefix + 'Цель действия отсутствует или скрыта',
              'events',
              location,
            );
            break;
          }
          if (step.kind === 'animate' && !linked.motion) {
            report(
              prefix + 'Choose an animation on the target',
              prefix + 'Настройте анимацию целевого слоя',
              'events',
              location,
            );
            break;
          }
        }
      }
    }
    if (
      !node.action &&
      (tag === 'a' || tag === 'button') &&
      a.page &&
      !project.pages.some((q) => q.id === a.page)
    )
      report('Linked page was deleted', 'Страница перехода удалена');
    if (!node.action && tag === 'a' && !a.page && (!a.href || a.href === '#'))
      report('Choose a page or URL', 'Укажите страницу или URL');
    if (tag === 'img' && !a.src && b?.kind !== 'field' && b?.kind !== 'record')
      report('Missing image', 'Укажите источник изображения');
    if (b?.kind === 'list' && conditionsOf(b).some((rule) => !rule.value.trim()))
      report('Enter a filter value', 'Укажите значение фильтра', 'data');
    if (parent && b && 'table' in b)
      report('Nested data source is ignored', 'Вложенная привязка будет пропущена', 'data');
    if (b?.kind === 'field' || b?.kind === 'input') {
      const field = b.kind === 'field';
      if (parent?.kind !== (field ? 'list' : 'form'))
        report(
          field ? 'Field outside a list' : 'Input outside a form',
          field ? 'Поле вне списка' : 'Поле вне формы',
          'data',
        );
      else if (field || !node.disabled) {
        if (!field && parent.fields.has(b.field))
          report('Duplicate form field', 'Колонка указана дважды', 'data');
        parent.fields.add(b.field);
      }
    }
    if (parent?.kind === 'form' && tag === 'button' && !a.page && !node.action && !node.disabled)
      parent.submit = true;
    const own: Scope | undefined =
      !parent && (b?.kind === 'form' || b?.kind === 'list')
        ? { kind: b.kind, fields: new Set(), submit: false }
        : undefined;
    node.children?.forEach((child) => inspect(page, child, own ?? parent, shared));
    if (own && !own.fields.size) report('No linked fields', 'Нет связанных полей', 'data');
    if (own?.kind === 'form' && !own.submit)
      report('Add a submit button', 'Добавьте кнопку отправки', 'data');
  }
  if (layer) inspect(current, layer);
  else {
    for (const node of [...project.header, ...project.footer]) inspect(current, node, undefined, true);
    for (const page of project.pages) for (const node of page.nodes) inspect(page, node);
  }
  return issues;
}
