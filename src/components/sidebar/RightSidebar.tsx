import { useState } from 'react';
import { Type } from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import { url, containers, texts, isContainer, isText, type SupportedTag } from '../../types/editor';
import { Section } from '../common/UI';
import { locked } from '../../utils/treeUtils';

import { StyleFields } from './StyleFields';

export function RightSidebar() {
  const m = useEditor(),
    { t, selected: n } = m;
  return (
    <>
      <div className="tabs">
        <strong>{t('Design', 'Дизайн')}</strong>
      </div>
      <div className="sideBody" key={n?.id}>
        {n ? (
          <Properties />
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
    { t } = m,
    n = m.selected!;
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
            <Type />
            <select
              aria-label="Tag"
              value={n.tag}
              onChange={(e) => m.update(n.id, { tag: e.target.value as SupportedTag })}
            >
              {(isContainer(n) ? containers : isText(n) ? texts : ['input', 'textarea', 'img'])
                .filter((tag) => !['header', 'footer'].includes(tag) || tag === n.tag)
                .map((tag) => (
                  <option key={tag}>{tag}</option>
                ))}
            </select>
          </div>
        </div>
      </div>
      <Section name={t('Content', 'Содержимое')} open>
        {isText(n) && (
          <>
            <textarea
              aria-label="Text content"
              rows={2}
              value={n.textContent ?? ''}
              onChange={(e) => m.update(n.id, { textContent: e.target.value, marks: undefined }, 'text')}
            />
          </>
        )}
        {isContainer(n) && (
          <label>
            {t('Layer name', 'Имя слоя')}
            <input value={n.name} onChange={(e) => m.update(n.id, { name: e.target.value }, 'name')} />
          </label>
        )}
        {n.tag === 'img' &&
          (['src', 'alt'] as const).map((k) => (
            <label key={k}>
              {k}
              {k === 'src' ? (
                <Address label="src" value={n.attributes.src ?? ''} commit={(v) => attr('src', v)} />
              ) : (
                <input value={n.attributes[k] ?? ''} onChange={(e) => attr(k, e.target.value)} />
              )}
            </label>
          ))}
        {['input', 'textarea'].includes(n.tag) && (
          <label>
            Placeholder
            <input
              value={n.attributes.placeholder ?? ''}
              onChange={(e) => attr('placeholder', e.target.value)}
            />
          </label>
        )}
        {['a', 'button'].includes(n.tag) && (
          <>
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
            Disabled
          </label>
        )}
      </Section>
      <StyleFields text={isText(n)} />
    </>
  );
}
