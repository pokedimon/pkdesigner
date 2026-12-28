import { z } from 'zod';

export const containers = ['div', 'section', 'header', 'footer', 'article', 'main', 'nav'] as const;
export const texts = ['h1', 'h2', 'h3', 'p', 'span', 'a', 'button'] as const;
export const tags = [...containers, ...texts, 'input', 'textarea', 'img'] as const;
export type SupportedTag = (typeof tags)[number];
export const states = ['Default', 'Hover', 'Active', 'Focus', 'Disabled'] as const;
export type State = (typeof states)[number];
export const properties = [
  'display',
  'flexDirection',
  'flexWrap',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignItems',
  'alignSelf',
  'justifyContent',
  'gap',
  'order',
  'gridTemplateColumns',
  'gridTemplateRows',
  'gridColumn',
  'gridRow',
  'overflow',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'zIndex',
  'width',
  'height',
  'minWidth',
  'minHeight',
  'maxWidth',
  'maxHeight',
  'aspectRatio',
  'objectFit',
  'padding',
  'margin',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'textDecoration',
  'textTransform',
  'textShadow',
  'whiteSpace',
  'WebkitLineClamp',
  'WebkitBoxOrient',
  'color',
  'backgroundColor',
  'backgroundImage',
  'backgroundSize',
  'backgroundPosition',
  'backgroundRepeat',
  'backgroundBlendMode',
  'borderRadius',
  'borderWidth',
  'borderStyle',
  'borderColor',
  'boxShadow',
  'opacity',
  'filter',
  'backdropFilter',
  'mixBlendMode',
  'cursor',
  'transform',
  'transformOrigin',
  'perspective',
  'rotate',
  'translate',
  'scale',
  'transition',
] as const;
export type Property = (typeof properties)[number];
const styles = z.partialRecord(z.enum(properties), z.string());
export type ElementStyles = z.infer<typeof styles>;
const id = z.string().regex(/^[a-zA-Z0-9_-]+$/);
export const url = z
  .string()
  .refine((v) => !v || /^(https?:\/\/|[/.#]|mailto:|tel:|data:image\/(png|jpeg|webp|gif);base64,)/i.test(v));
const attributes = z.strictObject({
  src: url.optional(),
  href: url.optional(),
  alt: z.string().optional(),
  type: z.enum(['text', 'button']).optional(),
  placeholder: z.string().optional(),
  rows: z.string().optional(),
  page: id.optional(),
});
const layer = z.partialRecord(z.enum(states), styles);
const column = z.string().regex(/^[a-z][a-z0-9_]{0,47}$/);
export const filterLimit = 6;
const condition = z.strictObject({
  field: column,
  op: z.enum(['eq', 'ne', 'gte', 'lte', 'contains']).optional(),
  value: z.string().max(512),
});
export type Condition = z.infer<typeof condition>;
const binding = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('record'),
    table: column,
    field: column,
    id: z.int().positive().optional(),
  }),
  z.strictObject({
    kind: z.literal('list'),
    table: column,
    limit: z.int().min(1).max(100),
    sort: column.optional(),
    order: z.enum(['asc', 'desc']).optional(),
    filter: condition
      .extend({
        and: z
          .array(condition)
          .max(filterLimit - 1)
          .optional(),
      })
      .optional(),
    searchable: z.boolean().optional(),
    sortable: z.boolean().optional(),
    paginate: z.boolean().optional(),
  }),
  z.strictObject({ kind: z.literal('field'), field: column }),
  z.strictObject({ kind: z.literal('form'), table: column }),
  z.strictObject({
    kind: z.literal('input'),
    field: column,
    type: z.enum(['text', 'integer', 'number', 'boolean', 'date', 'email']),
    required: z.boolean(),
  }),
]);
export type Binding = z.infer<typeof binding>;
export const actionKinds = ['scroll', 'toggle', 'show', 'hide', 'animate'] as const;
export const effects = ['fade', 'rise', 'drop', 'left', 'right', 'zoom', 'pulse'] as const;
export const triggers = ['load', 'view', 'hover', 'click', 'manual'] as const;
export const timings = ['ease', 'ease-out', 'ease-in', 'ease-in-out', 'linear'] as const;
const motion = z.strictObject({
  effect: z.enum(effects),
  trigger: z.enum(triggers),
  duration: z.int().min(50).max(10000),
  delay: z.int().min(0).max(30000),
  easing: z.enum(timings),
  repeat: z.boolean().optional(),
});
export type Motion = z.infer<typeof motion>;
export const stepLimit = 10;
const step = z.strictObject({
  kind: z.enum(actionKinds),
  target: z.union([id, z.literal('')]),
  wait: z.int().min(0).max(30000).optional(),
});
export type Step = z.infer<typeof step>;
const baseNode = z.strictObject({
  id,
  tag: z.enum(tags),
  action: step
    .extend({
      steps: z
        .array(step)
        .max(stepLimit - 1)
        .optional(),
    })
    .optional(),
  startHidden: z.boolean().optional(),
  motion: motion
    .extend({
      extra: z
        .array(motion)
        .max(triggers.length - 1)
        .optional(),
    })
    .refine(
      ({ trigger, extra = [] }) =>
        new Set([trigger, ...extra.map((v) => v.trigger)]).size === extra.length + 1,
    )
    .optional(),
  componentId: id.optional(),
  partId: id.optional(),
  styleId: id.optional(),
  binding: binding.optional(),
  name: z.string(),
  textContent: z.string().optional(),
  attributes,
  styles,
  variants: z.record(z.string().regex(/^\d+$/), layer).optional(),
  isHidden: z.boolean().optional(),
  isLocked: z.boolean().optional(),
  disabled: z.boolean().optional(),
  marks: z.array(z.object({ start: z.int().nonnegative(), end: z.int().positive(), styles })).optional(),
});
export type ElementNode = z.infer<typeof baseNode> & { children?: ElementNode[] };
export const isContainer = (n: ElementNode) => containers.some((t) => t === n.tag);
export const isText = (n: ElementNode) => texts.some((t) => t === n.tag);
const node: z.ZodType<ElementNode> = baseNode
  .extend({
    children: z.lazy(() => z.array(node)).optional(),
  })
  .refine((n) => !n.children?.length || isContainer(n));
const page = z.strictObject({
  id,
  name: z.string().min(1),
  path: z.string().regex(/^\/[a-z0-9_-]+(\/[a-z0-9_-]+)*$/),
  title: z.string(),
  description: z.string(),
  nodes: z.array(node),
});
export type Page = z.infer<typeof page>;
const named = { id, name: z.string().trim().min(1) };
const kitItem = z.discriminatedUnion('kind', [
  z.strictObject({
    ...named,
    kind: z.literal('component'),
    root: node.refine((n) => !['header', 'footer'].includes(n.tag)),
  }),
  z.strictObject({ ...named, kind: z.literal('style'), styles, variants: baseNode.shape.variants }),
  z.strictObject({ ...named, kind: z.literal('color'), value: z.string().regex(/^#[0-9a-f]{6}$/i) }),
]);
export type KitItem = z.infer<typeof kitItem>;
const asset = z.strictObject({ id, name: z.string(), src: url });
export type Asset = z.infer<typeof asset>;
export const projectSchema = z
  .strictObject({
    version: z.literal(1),
    id,
    name: z.string().min(1),
    home: id,
    pages: z.array(page).min(1),
    header: z.array(node),
    footer: z.array(node),
    widths: z.array(z.int().min(240).max(3840)).min(1),
    assets: z.array(asset).optional(),
    kit: z.array(kitItem).optional(),
    googleFonts: z.array(z.string().regex(/^[\w -]+$/)).optional(),
    fonts: z.array(
      z.object({
        family: z.string().regex(/^[\w -]+$/),
        src: z.string().regex(/^data:font\/(woff2?|ttf|otf);base64,[A-Za-z0-9+/=]+$/),
      }),
    ),
  })
  .refine((p) => {
    const unique = (items: string[]) => new Set(items).size === items.length;
    const ids = (nodes: ElementNode[]): string[] => nodes.flatMap((n) => [n.id, ...ids(n.children ?? [])]);
    return (
      p.pages.some((q) => q.id === p.home && q.path != '/404') &&
      unique((p.kit ?? []).map((item) => item.id)) &&
      (p.kit ?? []).every((item) => item.kind !== 'component' || unique(ids([item.root]))) &&
      unique((p.assets ?? []).map((a) => a.id)) &&
      unique(p.pages.map((q) => q.path)) &&
      unique(p.pages.map((q) => q.id)) &&
      p.widths.includes(1440) &&
      new Set(p.widths).size === p.widths.length &&
      unique(ids([...p.header, ...p.pages.flatMap((q) => q.nodes), ...p.footer])) &&
      p.header.every((n) => n.tag === 'header') &&
      p.footer.every((n) => n.tag === 'footer')
    );
  });
export type Project = z.infer<typeof projectSchema>;
export interface Entry {
  project: Project;
  folder: string;
  favorite: boolean;
  trashed: boolean;
  updated: number;
  opened: number;
  versions: { time: number; project: Project }[];
}
export interface Workspace {
  entries: Entry[];
  current: string | null;
  pageId: string | null;
}
