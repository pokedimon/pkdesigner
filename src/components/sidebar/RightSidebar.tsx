import { useConfirm } from '../../context/confirmation';
import { Choice } from '../common/Choice';
import { useRef, useState, lazy, Suspense } from 'react';
import {
  Component,
  Zap,
  Bold,
  Underline,
  Strikethrough,
  RemoveFormatting,
  House,
  Trash2,
  EyeOff,
  Eye,
} from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import {
  url,
  containers,
  texts,
  states,
  isContainer,
  isText,
  type SupportedTag,
  type ElementStyles,
} from '../../types/editor';
import { Button, Section } from '../common/UI';
import { readImage, addImages, imageTypes } from '../../utils/assets';
import { locked } from '../../utils/treeUtils';
import { resolve } from '../../utils/styles';
import { StyleFields } from './StyleFields';

const DataPanel = lazy(() => import('../backend/DataPanel'));
const Interactions = lazy(() => import('./Interactions'));

export function RightSidebar() {
  const m = useEditor(),
    { t, selected: n, tab } = m;
  return (
    <>
      <div className="tabs">
        {(['design', 'data', 'page'] as const).map((id) => (
          <Button key={id} className={id === tab ? 'under' : ''} onClick={() => m.setTab(id)}>
            {id === 'page'
              ? t('Page', 'Страница')
              : id === 'data'
                ? t('Data', 'Данные')
                : t('Design', 'Дизайн')}
          </Button>
        ))}
        <Button
          className={tab === 'events' ? 'under eventsTab' : 'eventsTab'}
          title={t('Interactions', 'События')}
          onClick={() => m.setTab('events')}
        >
          <Zap />
        </Button>
      </div>
      <div className="sideBody" key={tab === 'page' ? m.page.id : n?.id}>
        {tab === 'page' ? (
          <PageSettings />
        ) : n ? (
          tab === 'events' || tab === 'data' ? (
            <Suspense
              fallback={
                <div className="hint" role="status">
                  {t('Loading…', 'Загрузка…')}
                </div>
              }
            >
              {tab === 'events' ? <Interactions /> : <DataPanel />}
            </Suspense>
          ) : (
            <Properties />
          )
        ) : (
          <div className="hint">
            {t('Select a layer to edit its properties.', 'Выберите слой для редактирования.')}
          </div>
        )}
      </div>
    </>
  );
}
function Address({ label, value, commit }: { label: string; value: string; commit: (v: string) => void }) {
  const { t } = useEditor();
  const [draft, setDraft] = useState<string>();
  const valid = draft === undefined || url.safeParse(draft).success;
  return (
    <>
      <input
        aria-label={label}
        value={draft ?? value}
        aria-invalid={!valid}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        onBlur={() => {
          if (draft === undefined) return;
          if (valid) commit(draft);
          setDraft(undefined);
        }}
      />
      {!valid && (
        <small className="danger">
          {t('Use https:// or a path starting with /', 'Укажите https:// или путь с /')}
        </small>
      )}
    </>
  );
}
function Properties() {
  const m = useEditor(),
    { t, width, state, project } = m,
    n = m.selected!;
  const area = useRef<HTMLTextAreaElement>(null);
  const hide = resolve(n, project.widths, width, state).display === 'none';
  function mark(styles: ElementStyles) {
    const { selectionStart: start, selectionEnd: end } = area.current!;
    if (start === end) return m.notify(t('Select part of the text first', 'Сначала выделите текст'));
    m.update(n.id, { marks: [...(n.marks ?? []), { start, end, styles }] });
  }
  if (locked(m.nodes, n.id))
    return (
      <p className="hint">
        {t('Unlock this layer or its parent in Layers.', 'Снимите блокировку слоя или его родителя.')}
      </p>
    );
  const attr = (k: keyof typeof n.attributes, value: string) =>
    m.update(n.id, { attributes: { ...n.attributes, [k]: value || undefined } }, k);
  return (
    <>
      <div className="inspector">
        <div className="line">
          <strong>{m.ids.length > 1 ? m.ids.length + t(' selected', ' выбрано') : n.name}</strong>
          <div className="row">
            <Button
              title={t('Visibility at this width', 'Видимость на экране')}
              onClick={() => m.style({ display: hide ? 'block' : 'none' }, false)}
            >
              {hide ? <EyeOff /> : <Eye />}
            </Button>
            <Choice
              aria-label={t('Tag', 'Тег')}
              value={n.tag}
              onChange={(next) => m.update(n.id, { tag: next as SupportedTag })}
            >
              {(isContainer(n) ? containers : isText(n) ? texts : ['input', 'textarea', 'img'])
                .filter((tag) => !['header', 'footer'].includes(tag) || tag === n.tag)
                .map((tag) => (
                  <option key={tag}>{tag}</option>
                ))}
            </Choice>
          </div>
        </div>
        <div className="line">
          <span>{m.fluid ? m.styleWidth + ' px' : width === 1440 ? t('Base', 'База') : width + ' px'}</span>
          <Choice
            aria-label={t('State', 'Состояние')}
            value={state}
            onChange={(next) => m.setState(next as typeof state)}
          >
            {states.map((s) => (
              <option key={s} value={s}>
                {t(
                  s,
                  {
                    Default: 'Обычное',
                    Hover: 'Наведение',
                    Active: 'Нажатие',
                    Focus: 'В фокусе',
                    Disabled: 'Отключено',
                  }[s],
                )}
              </option>
            ))}
          </Choice>
        </div>
      </div>
      {(n.componentId || n.styleId) && (
        <Button
          className="kitLink"
          onClick={() => {
            m.setLeft(true);
            m.setPanel('kit');
          }}
        >
          <Component />
          {project.kit?.find((v) => v.id === (n.componentId ?? n.styleId))?.name ??
            t('Library', 'Библиотека')}
        </Button>
      )}
      <Section name={t('Content', 'Содержимое')} open>
        {isText(n) && (
          <>
            <textarea
              ref={area}
              aria-label={t('Text content', 'Текст')}
              rows={2}
              value={n.textContent ?? ''}
              onChange={(e) => m.update(n.id, { textContent: e.target.value, marks: undefined }, 'text')}
            />
            <div className="row">
              <Button title={t('Bold', 'Жирный')} onClick={() => mark({ fontWeight: '700' })}>
                <Bold />
              </Button>
              <Button
                title={t('Underline', 'Подчеркнуть')}
                onClick={() => mark({ textDecoration: 'underline' })}
              >
                <Underline />
              </Button>
              <Button
                title={t('Strike', 'Зачеркнуть')}
                onClick={() => mark({ textDecoration: 'line-through' })}
              >
                <Strikethrough />
              </Button>
              <Button
                title={t('Clear formatting', 'Очистить форматирование')}
                onClick={() => m.update(n.id, { marks: undefined })}
              >
                <RemoveFormatting />
              </Button>
            </div>
          </>
        )}
        {isContainer(n) && (
          <label>
            {t('Layer name', 'Имя слоя')}
            <input value={n.name} onChange={(e) => m.update(n.id, { name: e.target.value }, 'name')} />
          </label>
        )}
        {n.tag === 'img' && (
          <label>
            {t('Upload image', 'Загрузить изображение')}
            <input
              type="file"
              accept={imageTypes.join(',')}
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                try {
                  const asset = await readImage(file);
                  m.store.edit((p) => addImages(p, [asset], n.id));
                } catch {
                  m.notify(
                    t(
                      'Choose a valid PNG, JPEG, WebP or GIF.',
                      'Выберите изображение PNG, JPEG, WebP или GIF.',
                    ),
                  );
                }
              }}
            />
          </label>
        )}
        {n.tag === 'img' &&
          (['src', 'alt'] as const).map((k) => (
            <label key={k}>
              {t(k, k === 'src' ? 'Адрес изображения' : 'Описание изображения')}
              {k === 'src' ? (
                <Address
                  label={t('src', 'Адрес изображения')}
                  value={n.attributes.src ?? ''}
                  commit={(v) => attr('src', v)}
                />
              ) : (
                <input value={n.attributes[k] ?? ''} onChange={(e) => attr(k, e.target.value)} />
              )}
            </label>
          ))}
        {['input', 'textarea'].includes(n.tag) && (
          <label>
            {t('Placeholder', 'Подсказка')}
            <input
              value={n.attributes.placeholder ?? ''}
              onChange={(e) => attr('placeholder', e.target.value)}
            />
          </label>
        )}
        {['a', 'button'].includes(n.tag) && (
          <>
            <Choice
              aria-label={t('Link to', 'Переход')}
              value={n.attributes.page ?? ''}
              onChange={(next) => attr('page', next)}
            >
              <option value="">{t('Link to…', 'Переход…')}</option>
              {project.pages.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.name}
                </option>
              ))}
            </Choice>
            {n.attributes.page && !project.pages.some((q) => q.id === n.attributes.page) && (
              <Button className="danger" onClick={() => attr('page', '')}>
                {t('Clear broken link', 'Удалить нерабочую ссылку')}
              </Button>
            )}
            {!n.attributes.page && n.tag === 'a' && (
              <Address label="URL" value={n.attributes.href ?? ''} commit={(v) => attr('href', v)} />
            )}
          </>
        )}
        {['button', 'input', 'textarea'].includes(n.tag) && (
          <label className="row">
            <input
              type="checkbox"
              checked={!!n.disabled}
              onChange={(e) => m.update(n.id, { disabled: e.target.checked })}
            />
            {t('Disabled', 'Отключено')}
          </label>
        )}
      </Section>
      <StyleFields text={isText(n)} />
    </>
  );
}
function PageSettings() {
  const ask = useConfirm();
  const m = useEditor(),
    { project: p, page: q, t, store } = m;
  const [draft, setPath] = useState<string>();
  const path = draft ?? q.path;
  const valid =
    /^\/[a-z0-9_-]+(\/[a-z0-9_-]+)*$/.test(path) &&
    !p.pages.some((page) => page !== q && page.path === path) &&
    (p.home !== q.id || path !== '/404');
  return (
    <Section name={t('Page settings', 'Свойства страницы')} open>
      <label>
        {t('Name', 'Имя')}
        <input
          key={q.name}
          defaultValue={q.name}
          onBlur={(e) => {
            const name = e.target.value.trim() || q.name;
            e.target.value = name;
            if (q.name !== name) m.updatePage({ name });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
      </label>
      <label>
        URL {p.home === q.id ? '( / )' : ''}
        <input
          value={path}
          onChange={(e) => setPath(e.target.value)}
          onBlur={() => {
            if (valid && q.path !== path) {
              m.updatePage({ path });
              setPath(undefined);
            }
          }}
        />
      </label>
      {!valid && (
        <span className="danger">
          {t('Use a unique path like /blog/post', 'Нужен уникальный путь вида /blog/post')}
        </span>
      )}
      <label>
        {t('SEO title', 'Заголовок для поиска')}
        <input value={q.title} onChange={(e) => m.updatePage({ title: e.target.value }, 'title')} />
      </label>
      <label>
        {t('SEO description', 'Описание для поиска')}
        <textarea
          value={q.description}
          onChange={(e) => m.updatePage({ description: e.target.value }, 'desc')}
        />
      </label>
      <Button
        disabled={p.home === q.id || q.path === '/404'}
        onClick={() => store.edit((project) => ({ ...project, home: q.id }))}
      >
        <House />
        {t('Set as home', 'Сделать главной')}
      </Button>
      <Button
        className="danger"
        disabled={p.home === q.id}
        onClick={async () => {
          if (
            !(await ask({
              title: t('Delete page?', 'Удалить страницу?'),
              detail: t(
                'Remove “' + q.name + '” and its layers? Check links to this page after deletion.',
                'Удалить «' + q.name + '» вместе со слоями? После удаления проверьте ссылки на страницу.',
              ),
              action: t('Delete page', 'Удалить страницу'),
              danger: true,
            }))
          )
            return;
          store.edit((project) => ({ ...project, pages: project.pages.filter((a) => a.id !== q.id) }));
          m.visit(p.home);
        }}
      >
        <Trash2 />
        {t('Delete page', 'Удалить страницу')}
      </Button>
    </Section>
  );
}
