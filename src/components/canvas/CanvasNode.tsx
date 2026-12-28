import { listSource } from '../../utils/listSource';
import { interactionAttrs } from '../../utils/interactions';
import { LiveData, LiveForm } from '../../export/Bindings';
import { imageSource } from '../../export/visitor.js';
import { connection, type Row } from '../../utils/backend';
import { createElement, useState, type CSSProperties, type MouseEvent } from 'react';
import { useEditor } from '../../context/useEditor';
import { type ElementNode, type State, isText, isContainer } from '../../types/editor';
import { resolve } from '../../utils/styles';

import { draggable } from '../dnd';

function rich(n: ElementNode) {
  const str = n.textContent ?? '';
  if (!n.marks?.length) return str;
  const stops = Array.from(new Set([0, str.length, ...n.marks.flatMap((m) => [m.start, m.end])])).sort(
    (a, b) => a - b,
  );
  return stops.slice(1).map((end, i) => {
    const start = stops[i];
    const styles = Object.assign(
      {},
      ...n.marks!.filter((m) => m.start <= start && m.end >= end).map((m) => m.styles),
    );
    return (
      <span key={start} style={styles}>
        {str.slice(start, end)}
      </span>
    );
  });
}
function thumbnail(n: ElementNode): React.ReactNode {
  if (n.isHidden) return null;
  const voidTag = ['input', 'img', 'textarea'].includes(n.tag);
  return createElement(
    n.tag,
    { key: n.id, style: n.styles as CSSProperties, src: n.attributes.src },
    voidTag ? undefined : (n.children?.map(thumbnail) ?? rich(n)),
  );
}
export function Thumbnail({ nodes }: { nodes: ElementNode[] }) {
  return (
    <div inert className="mini paper">
      {nodes.map(thumbnail)}
    </div>
  );
}
type NodeProps = {
  node: ElementNode;
  width: number;
  passive?: boolean;
  parentLocked?: boolean;
  record?: Row;
  form?: boolean;
};
export function CanvasNode(props: NodeProps) {
  const { preview, project } = useEditor();
  const n = props.node,
    b = n.binding;
  if (n.isHidden) return null;
  if (preview && b && !props.form && !props.record) {
    const site = connection(project.id)?.id;
    if (b.kind === 'list' || b.kind === 'record') {
      return (
        <LiveData site={site} table={b.table} {...listSource(b)}>
          {(row) => <RenderedNode key={row.id} {...props} record={row} />}
        </LiveData>
      );
    }
    if (b.kind === 'form' && isContainer(n))
      return (
        <LiveForm site={site} table={b.table}>
          <RenderedNode {...props} form />
        </LiveForm>
      );
  }
  return <RenderedNode {...props} />;
}
function RenderedNode({ node: n, width, passive = false, parentLocked = false, record, form }: NodeProps) {
  const m = useEditor(),
    { preview } = m;
  const [editing, edit] = useState(false);
  const [mode, setMode] = useState<State>('Default');
  const selected = !passive && !preview && m.selectedIds.has(n.id);
  const blocked = parentLocked || n.isLocked;
  const b = n.binding;
  const input = form && b?.kind === 'input' ? b : null;
  const value =
    record && (b?.kind === 'field' || b?.kind === 'record') && Object.hasOwn(record, b.field)
      ? String(record[b.field] ?? '')
      : undefined;
  const state = selected ? m.state : n.disabled ? 'Disabled' : preview ? mode : 'Default';
  const styles = resolve(n, m.project.widths, width, state);
  const a = n.attributes;
  const page = m.project.pages.find((q) => q.id === a.page);
  const href = page ? '#' + (page.id === m.project.home ? '/' : page.path) : a.href;
  const css = Object.fromEntries(
    Object.entries(styles).map(([k, v]) => [
      k,
      v.replace(
        /([\d.]+)v([wh])\b/g,
        (_, num, axis) => (Number(num) * (axis === 'w' ? width : m.height)) / 100 + 'px',
      ),
    ]),
  ) as CSSProperties;
  if (!preview) css.cursor = 'default';
  if (
    (css.display === 'inline' || (!css.display && ['a', 'span'].includes(n.tag))) &&
    (css.width || css.height)
  )
    css.display = 'inline-block';
  if (!preview && selected && css.display === 'none') {
    css.display = 'block';
    css.opacity = 0.4;
  }
  if (css.WebkitLineClamp)
    Object.assign(css, { display: '-webkit-box', WebkitBoxOrient: 'vertical', overflow: 'hidden' });
  const interaction = preview ? interactionAttrs(n) : {};
  const common = {
    ...interaction,
    'data-node': n.id,
    'data-selected': selected || undefined,
    'data-hover': (!passive && !preview && m.hover === n.id) || undefined,
    style: css,
    src: n.tag === 'img' && value !== undefined ? imageSource(value) : a.src || undefined,
    'data-column': input?.field,
    'data-kind': input?.type,
    'aria-label': input?.field,
    required: input?.required,
    step: input?.type === 'number' ? 'any' : undefined,
    alt: a.alt,
    type:
      form && n.tag === 'button' && !page && !n.action
        ? 'submit'
        : input
          ? input.type === 'integer'
            ? 'number'
            : input.type === 'boolean' || input.type === 'date'
              ? 'text'
              : input.type
          : n.tag === 'button' && n.action
            ? 'button'
            : a.type,
    'data-pk-date': input?.type === 'date' ? '' : undefined,
    pattern: input?.type === 'boolean' ? 'true|false' : undefined,
    placeholder: a.placeholder,
    rows: a.rows ? Number(a.rows) : undefined,
    disabled: preview && n.disabled,
    href: n.tag === 'a' && !n.action && !n.disabled ? href : undefined,
    target: n.tag === 'a' && href?.startsWith('http') ? '_blank' : undefined,
    rel: n.tag === 'a' ? 'noopener noreferrer' : undefined,
    tabIndex: preview ? (interaction.role ? 0 : undefined) : -1,
    onClick: (e: MouseEvent) => {
      e.stopPropagation();
      if (!preview) {
        e.preventDefault();
        if (!passive && !editing) m.select(n.id, e.shiftKey);
        return;
      }
      if (n.disabled || n.action) {
        e.preventDefault();
        return;
      }
      if (page && (n.tag === 'a' || n.tag === 'button')) {
        e.preventDefault();
        m.previewPage(page);
      } else if (n.tag === 'a' && href?.startsWith('/')) {
        e.preventDefault();
        location.assign('#' + href);
      }
    },
  };
  const handlers = preview
    ? {
        onFocus: () => setMode('Focus'),
        onBlur: () => setMode('Default'),
        onMouseEnter: () => setMode('Hover'),
        onMouseLeave: () => setMode('Default'),
        onMouseDown: () => setMode('Active'),
        onMouseUp: () => setMode('Hover'),
      }
    : passive
      ? {}
      : {
          ...draggable(m, n, !!blocked),
          draggable: !editing && !blocked,
          onMouseOver: (e: MouseEvent) => {
            e.stopPropagation();
            m.hoverId(n.id);
          },
          onMouseLeave: () => m.hoverId(''),
          onDoubleClick: (e: MouseEvent) => {
            e.stopPropagation();
            if (isText(n) && !blocked) edit(true);
          },
          onContextMenu: (e: MouseEvent) => {
            e.preventDefault();
            e.stopPropagation();
            if (!selected) m.select(n.id);
            m.setMenu({ x: e.clientX, y: e.clientY });
          },
        };
  if (editing && !preview)
    return (
      <input
        data-node={n.id}
        autoFocus
        className="direct"
        style={css}
        defaultValue={n.textContent}
        onFocus={(e) => e.target.select()}
        onBlur={(e) => {
          if (e.target.value !== n.textContent)
            m.update(n.id, { textContent: e.target.value, marks: undefined });
          edit(false);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') {
            e.currentTarget.value = n.textContent ?? '';
            e.currentTarget.blur();
          } else if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    );
  const children = isContainer(n) ? (
    n.children?.length ? (
      n.children.map((child) => (
        <CanvasNode
          key={child.id}
          node={child}
          record={record}
          form={form}
          width={width}
          passive={passive}
          parentLocked={blocked}
        />
      ))
    ) : !preview ? (
      <div className="dropHint">{m.t('Drop here', 'Поместите сюда')}</div>
    ) : null
  ) : isText(n) ? (
    (value ?? rich(n))
  ) : undefined;
  return createElement(n.tag, { ...common, ...handlers }, children);
}
