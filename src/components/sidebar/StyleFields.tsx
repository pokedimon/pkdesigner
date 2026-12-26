import { AlignLeft, AlignRight, AlignCenter, AlignJustify, RotateCcw } from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import type { Property, ElementStyles } from '../../types/editor';
import { localStyles, resolve } from '../../utils/styles';
import { ColorPickerInput } from '../common/ColorPickerInput';
import { Button, Section } from '../common/UI';
const options: Partial<Record<Property, string>> = {
  display: 'block inline inline-block flex inline-flex grid none',
  flexDirection: 'row column row-reverse column-reverse',
  flexWrap: 'nowrap wrap wrap-reverse',
  justifyContent: 'start center end space-between space-around space-evenly',
  alignItems: 'stretch start center end baseline',
  alignSelf: 'auto stretch start center end',
  position: 'static relative absolute fixed sticky',
  overflow: 'visible hidden auto scroll clip',
  objectFit: 'cover contain fill scale-down none',
  textTransform: 'none uppercase lowercase capitalize',
  textDecoration: 'none underline line-through overline',
  whiteSpace: 'normal nowrap pre pre-wrap pre-line',
  backgroundRepeat: 'no-repeat repeat repeat-x repeat-y',
  borderStyle: 'solid dashed dotted double none',
  mixBlendMode: 'normal multiply screen overlay darken lighten difference color hue',
  cursor: 'auto default pointer grab text crosshair',
};
const russian: Partial<Record<Property, string>> = {
  display: 'Тип',
  gap: 'Интервал',
  width: 'Ширина',
  height: 'Высота',
  minHeight: 'Мин. высота',
  maxHeight: 'Макс. высота',
  minWidth: 'Мин. ширина',
  maxWidth: 'Макс. ширина',
  fontFamily: 'Гарнитура',
  fontSize: 'Размер',
  fontWeight: 'Толщина',
  color: 'Цвет',
  lineHeight: 'Интерлиньяж',
  letterSpacing: 'Трекинг',
  textAlign: 'По горизонтали',
  backgroundColor: 'Фон',
  backgroundImage: 'Слои фона',
  backgroundSize: 'Масштаб',
  backgroundPosition: 'Положение',
  backgroundRepeat: 'Повтор',
  padding: 'Внутренние',
  margin: 'Внешние',
  borderColor: 'Цвет рамки',
  borderStyle: 'Стиль рамки',
  borderWidth: 'Толщина рамки',
  borderRadius: 'Скругление',
  opacity: 'Непрозрачность',
  overflow: 'Переполнение',
  position: 'Позиция',
  boxShadow: 'Тень',
  order: 'Порядок',
  rotate: 'Поворот',
  scale: 'Масштаб',
  translate: 'Смещение',
  textShadow: 'Тень текста',
  textDecoration: 'Оформление',
  textTransform: 'Регистр',
  filter: 'Фильтр',
  perspective: 'Перспектива',
};
function label(k: Property) {
  return k[0].toUpperCase() + k.slice(1).replace(/[A-Z]/g, (l) => ' ' + l.toLowerCase());
}
const units = ['px', '%', 'em', 'rem', 'vh', 'vw', 'auto', 'fit-content', 'min-content', 'max-content'];
const hints: ElementStyles = {
  width: 'auto',
  height: 'auto',
  fontSize: '16px',
  lineHeight: 'normal',
  letterSpacing: '0px',
  backgroundImage: 'url(…) or gradient',
  boxShadow: '0 4px 12px #0002',
  filter: 'blur(8px)',
  transform: 'skew(15deg)',
  gridTemplateColumns: '1fr 1fr',
};
function Field({ k }: { k: Property }) {
  const m = useEditor(),
    n = m.selected!;
  const own = localStyles(n, m.styleWidth, m.state)[k];
  const val = resolve(n, m.project.widths, m.width, m.state)[k] ?? '';
  const change = (v: string) => m.style({ [k]: v });
  const name = label(k),
    title = m.t(name, russian[k] ?? name);
  const isColor = ['color', 'backgroundColor', 'borderColor'].includes(k);
  const list =
    k === 'fontFamily'
      ? [
          'Inter Variable',
          'DM Serif Display',
          'Arial',
          'Georgia',
          'monospace',
          ...(m.project.googleFonts ?? []),
          ...m.project.fonts.map((f) => f.family),
        ]
      : k === 'fontWeight'
        ? ['300', '400', '500', '600', '700', '800', '900']
        : k === 'backgroundImage'
          ? [
              'linear-gradient(135deg, #4854ee, #58dae5)',
              'radial-gradient(circle, #ffae83, #b5547a)',
              'url("/images/lake.jpg")',
            ]
          : k === 'filter' || k === 'backdropFilter'
            ? ['blur(8px)', 'grayscale(1)', 'brightness(1.2)']
            : k === 'transform'
              ? ['skew(15deg)', 'rotate(45deg)']
              : k === 'boxShadow'
                ? ['0 6px 24px #0003', 'inset 0 2px 6px #0003']
                : null;
  const numeric =
    /^(width|height|minWidth|maxWidth|minHeight|maxHeight|fontSize|gap|top|left|right|bottom|flexBasis|letterSpacing)$/.test(
      k,
    );
  const number = val.match(/^(-?[\d.]+)(px|%|em|rem|vh|vw)?$/);
  return (
    <div className="field">
      <span
        title={
          k +
          ' · ' +
          (own
            ? m.t('Local', 'Задан здесь')
            : val
              ? m.t('Inherited', 'Унаследован')
              : m.t('Default', 'По умолчанию'))
        }
        className={own ? 'own' : val ? 'inherited' : ''}
      >
        {title}
      </span>
      <div className="control">
        {isColor && <ColorPickerInput value={val} onChange={change} />}
        {k === 'textAlign' ? (
          ['left', 'center', 'right', 'justify'].map((align, i) => {
            const Icon = [AlignLeft, AlignCenter, AlignRight, AlignJustify][i];
            return (
              <Button
                key={align}
                title={align}
                className={val === align ? 'active' : ''}
                onClick={() => change(align)}
              >
                <Icon />
              </Button>
            );
          })
        ) : options[k] ? (
          <select aria-label={name} value={val} onChange={(e) => change(e.target.value)}>
            <option value="">—</option>
            {Array.from(new Set([...(options[k]?.split(' ') ?? []), ...(val ? [val] : [])])).map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        ) : (
          <>
            <input
              aria-label={name}
              list={list ? k : undefined}
              value={val}
              placeholder={hints[k] ?? '—'}
              onChange={(e) => change(e.target.value)}
              onKeyDown={(e) => {
                if (number && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
                  e.preventDefault();
                  change(
                    Number(number[1]) +
                      (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1) +
                      (number[2] ?? ''),
                  );
                }
              }}
              onBlur={(e) => {
                if (numeric && /^-?\d+(\.\d+)?$/.test(e.target.value)) change(e.target.value + 'px');
              }}
            />
            {list && (
              <datalist id={k}>
                {list.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </datalist>
            )}
            {numeric && (
              <select
                className="units"
                aria-label={name + ' unit'}
                value={number?.[2] ?? ''}
                onChange={(e) =>
                  change((units.indexOf(e.target.value) < 6 ? (number?.[1] ?? '0') : '') + e.target.value)
                }
              >
                <option value="" disabled>
                  ±
                </option>
                {units.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            )}
          </>
        )}
      </div>
      <button
        className="reset"
        title={m.t('Reset ', 'Сбросить ') + title}
        disabled={!own}
        onClick={() => change('')}
      >
        <RotateCcw size={12} />
      </button>
    </div>
  );
}
function fields(...keys: Property[]) {
  return keys.map((k) => <Field key={k} k={k} />);
}
export function StyleFields({ text }: { text: boolean }) {
  const { t } = useEditor();
  return (
    <>
      {text && (
        <Section name={t('Typography', 'Типографика')} open>
          {fields('fontSize', 'fontWeight', 'textAlign', 'color')}
        </Section>
      )}
      <Section name={t('Layout', 'Расположение')} open>
        {fields(
          'width',
          'height',
          'display',
          'gap',
          'flexDirection',
          'alignItems',
          'justifyContent',
          'margin',
          'padding',
        )}
      </Section>
      <Section name={t('Appearance', 'Оформление')} open>
        {fields('backgroundColor', 'borderWidth', 'borderStyle', 'borderRadius', 'borderColor', 'opacity')}
      </Section>
    </>
  );
}
