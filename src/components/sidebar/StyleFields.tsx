import { openChoices } from '../../export/choices.js';
import { Choice } from '../common/Choice';
import { LayoutControls } from './LayoutControls';
import { useState } from 'react';
import { AlignLeft, AlignRight, AlignCenter, AlignJustify, RotateCcw, Plus } from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import type { Property, ElementStyles } from '../../types/editor';
import { localStyles, resolve, sides } from '../../utils/styles';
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
const russian: Record<Property, string> = {
  flexDirection: 'Направление',
  flexWrap: 'Перенос',
  flexGrow: 'Рост',
  flexShrink: 'Сжатие',
  flexBasis: 'Основа',
  alignItems: 'Поперёк оси',
  alignSelf: 'Положение слоя',
  justifyContent: 'Вдоль оси',
  gridTemplateColumns: 'Столбцы',
  gridTemplateRows: 'Строки',
  gridColumn: 'Столбец',
  gridRow: 'Строка',
  top: 'Сверху',
  right: 'Справа',
  bottom: 'Снизу',
  left: 'Слева',
  zIndex: 'Уровень',
  aspectRatio: 'Пропорции',
  objectFit: 'Заполнение',
  whiteSpace: 'Пробелы',
  WebkitLineClamp: 'Число строк',
  WebkitBoxOrient: 'Ориентация',
  backgroundBlendMode: 'Смешение фона',
  backdropFilter: 'Фильтр фона',
  mixBlendMode: 'Наложение',
  cursor: 'Курсор',
  transform: 'Преобразование',
  transformOrigin: 'Точка отсчёта',
  transition: 'Переход',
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
const choices: Record<string, string> = {
  block: 'Блок',
  inline: 'В строке',
  'inline-block': 'Строчный блок',
  flex: 'Flex',
  'inline-flex': 'Строчный Flex',
  grid: 'Сетка',
  none: 'Нет',
  row: 'Строка',
  column: 'Столбец',
  'row-reverse': 'Справа налево',
  'column-reverse': 'Снизу вверх',
  nowrap: 'Без переноса',
  wrap: 'С переносом',
  'wrap-reverse': 'Перенос в обратном порядке',
  start: 'В начале',
  end: 'В конце',
  center: 'По центру',
  'flex-start': 'В начале оси',
  'flex-end': 'В конце оси',
  'space-between': 'Между элементами',
  'space-around': 'Вокруг элементов',
  'space-evenly': 'Равномерно',
  stretch: 'Растянуть',
  baseline: 'Базовая линия',
  auto: 'Авто',
  static: 'Статично',
  relative: 'Относительно',
  absolute: 'Абсолютно',
  fixed: 'Фиксировано',
  sticky: 'Закрепить при прокрутке',
  visible: 'Показывать',
  hidden: 'Скрыть',
  scroll: 'Прокрутка',
  clip: 'Обрезать',
  cover: 'Заполнить',
  contain: 'Вписать',
  fill: 'Растянуть',
  'scale-down': 'Уменьшить',
  uppercase: 'Прописные',
  lowercase: 'Строчные',
  capitalize: 'Первые заглавные',
  underline: 'Подчеркнуть',
  'line-through': 'Зачеркнуть',
  overline: 'Черта сверху',
  normal: 'Обычный',
  pre: 'Как в исходнике',
  'pre-wrap': 'Сохранить с переносом',
  'pre-line': 'Сохранить строки',
  'no-repeat': 'Не повторять',
  repeat: 'Повторять',
  'repeat-x': 'По горизонтали',
  'repeat-y': 'По вертикали',
  solid: 'Сплошная',
  dashed: 'Штриховая',
  dotted: 'Точечная',
  double: 'Двойная',
  multiply: 'Умножение',
  screen: 'Экран',
  overlay: 'Перекрытие',
  darken: 'Затемнение',
  lighten: 'Осветление',
  difference: 'Разница',
  color: 'Цвет',
  hue: 'Оттенок',
  default: 'По умолчанию',
  pointer: 'Указатель',
  grab: 'Захват',
  text: 'Текст',
  crosshair: 'Перекрестие',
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
    title = m.t(name, russian[k]);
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
  const suggest = (input: HTMLInputElement, key = '') => {
    if (list)
      openChoices(
        input,
        [...new Set(list)].map((value) => ({ label: value, value })),
        val,
        change,
        key,
        true,
      );
  };
  const numeric =
    /^(width|height|minWidth|maxWidth|minHeight|maxHeight|fontSize|gap|top|left|right|bottom|flexBasis|letterSpacing)$/.test(
      k,
    );
  const number = val.match(/^(-?[\d.]+)(px|%|em|rem|vh|vw)?$/);
  return (
    <div className="field">
      <span
        data-tip={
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
        {isColor && (
          <ColorPickerInput
            label={m.t('Pick color · ', 'Выбор цвета · ') + title}
            value={val}
            onChange={change}
          />
        )}
        {k === 'textAlign' ? (
          ['left', 'center', 'right', 'justify'].map((align, i) => {
            const Icon = [AlignLeft, AlignCenter, AlignRight, AlignJustify][i];
            return (
              <Button
                key={align}
                title={m.t(align, ['Слева', 'По центру', 'Справа', 'По ширине'][i])}
                className={val === align ? 'active' : ''}
                onClick={() => change(align)}
              >
                <Icon />
              </Button>
            );
          })
        ) : options[k] ? (
          <Choice aria-label={title} value={val} onChange={(next) => change(next)}>
            <option value="">—</option>
            {Array.from(new Set([...(options[k]?.split(' ') ?? []), ...(val ? [val] : [])])).map((option) => (
              <option key={option} value={option}>
                {m.t(option, choices[option] ?? option)}
              </option>
            ))}
          </Choice>
        ) : (
          <>
            <input
              aria-label={title}
              autoComplete="off"
              role={list ? 'combobox' : undefined}
              aria-autocomplete={list ? 'list' : undefined}
              aria-expanded={list ? false : undefined}
              onClick={(e) => suggest(e.currentTarget)}
              value={val}
              placeholder={
                k === 'backgroundImage' ? m.t(hints[k]!, 'url(…) или градиент') : (hints[k] ?? '—')
              }
              onChange={(e) => change(e.target.value)}
              onKeyDown={(e) => {
                if (list && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                  e.preventDefault();
                  suggest(e.currentTarget, e.key);
                  return;
                }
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

            {numeric && (
              <Choice
                className="units"
                aria-label={title + m.t(' unit', ' · единица измерения')}
                value={number?.[2] ?? ''}
                onChange={(next) => change((units.indexOf(next) < 6 ? (number?.[1] ?? '0') : '') + next)}
              >
                <option value="" disabled>
                  ±
                </option>
                {units.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </Choice>
            )}
          </>
        )}
      </div>
      <button
        className="reset"
        aria-label={m.t('Reset ', 'Сбросить ') + title}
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
function Spacing() {
  const m = useEditor(),
    css = resolve(m.selected!, m.project.widths, m.width, m.state);
  function inputs(k: 'margin' | 'padding') {
    const values = sides(css[k]);
    return values.map((v, i) => (
      <input
        key={i + '-' + v}
        aria-label={m.t(
          k + ' ' + ['top', 'right', 'bottom', 'left'][i],
          russian[k] + ' ' + ['сверху', 'справа', 'снизу', 'слева'][i],
        )}
        defaultValue={v}
        onBlur={(e) => {
          const next = [...values],
            value = e.target.value.trim() || '0px';
          if (value === v) return;
          next[i] = /^-?\d+(\.\d+)?$/.test(value) ? value + 'px' : value;
          m.style({ [k]: next.join(' ') });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    ));
  }
  return (
    <div className="boxModel">
      <small>{m.t('margin', 'Внешние')}</small>
      {inputs('margin')}
      <div>
        <small>{m.t('padding', 'Внутренние')}</small>
        {inputs('padding')}
        <b />
      </div>
    </div>
  );
}
export function StyleFields({ text }: { text: boolean }) {
  const { t, show, style, selected, width, state, project } = useEditor();
  const css = resolve(selected!, project.widths, width, state);
  return (
    <>
      <Section name={t('Typography', 'Типографика')} open={text}>
        {fields('fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textAlign', 'color')}
        <details>
          <summary>{t('More text options', 'Ещё настройки текста')}</summary>
          <div className="fields">
            {fields('textDecoration', 'textTransform', 'whiteSpace', 'textShadow', 'WebkitLineClamp')}
            <Button onClick={() => show('fonts')}>{t('Manage fonts', 'Управление шрифтами')}</Button>
          </div>
        </details>
      </Section>
      <Section name={t('Layout', 'Расположение')} open={!text}>
        {!text && <LayoutControls css={css} />}
        {fields('display', 'gap', 'order', 'overflow')}
        <details open={!!css.display?.includes('flex')}>
          <summary>{t('Flex properties', 'Свойства Flex')}</summary>
          <div className="fields">
            {fields(
              'flexDirection',
              'flexWrap',
              'alignItems',
              'justifyContent',
              'alignSelf',
              'flexGrow',
              'flexShrink',
              'flexBasis',
            )}
          </div>
        </details>
        <details open={css.display === 'grid'}>
          <summary>{t('Grid properties', 'Свойства сетки')}</summary>
          <div className="fields">
            {fields('gridTemplateColumns', 'gridTemplateRows', 'gridColumn', 'gridRow')}
          </div>
        </details>
      </Section>
      <Section name={t('Size', 'Размеры')} open>
        {fields(
          'width',
          'height',
          'minWidth',
          'maxWidth',
          'minHeight',
          'maxHeight',
          'aspectRatio',
          'objectFit',
        )}
      </Section>
      <Section name={t('Position', 'Позиционирование')}>
        {fields('position', 'top', 'right', 'bottom', 'left', 'zIndex')}
      </Section>
      <Section name={t('Spacing', 'Отступы')}>
        <Spacing />
        {fields('margin', 'padding')}
      </Section>
      <Section name={t('Appearance', 'Оформление')}>
        <input
          type="range"
          min="0"
          max="1"
          step=".01"
          value={css.opacity ?? 1}
          onChange={(e) => style({ opacity: e.target.value })}
        />
        {fields(
          'opacity',
          'backgroundColor',
          'backgroundImage',
          'backgroundPosition',
          'backgroundSize',
          'backgroundRepeat',
          'backgroundBlendMode',
        )}
        <Gradient />
        {fields('borderRadius', 'borderStyle', 'borderWidth', 'borderColor')}
        <Edges />
        {fields('boxShadow', 'filter', 'backdropFilter', 'mixBlendMode', 'cursor')}
      </Section>
      <Section name={t('Transform', 'Трансформация')}>
        {fields('rotate', 'scale', 'translate', 'transform', 'transformOrigin', 'perspective', 'transition')}
      </Section>
    </>
  );
}
function Edges() {
  const m = useEditor(),
    css = resolve(m.selected!, m.project.widths, m.width, m.state);
  const { t } = m;
  return (
    <details>
      <summary>{t('Edit individual edges', 'Отдельные стороны')}</summary>
      {(['borderRadius', 'borderWidth', 'borderStyle', 'borderColor'] as const).map((k) => {
        const slots = sides(
          css[k] ?? (k === 'borderStyle' ? 'solid' : k === 'borderColor' ? '#000000' : '0px'),
        );
        return (
          <div key={k}>
            <small>{t(label(k), russian[k]!)}</small>
            <div className="row">
              {slots.map((val, i) => {
                const edge = (k === 'borderRadius' ? ['↖', '↗', '↘', '↙'] : ['↑', '→', '↓', '←'])[i];
                return (
                  <label key={i}>
                    {edge}
                    <input
                      key={val}
                      defaultValue={val}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        if (!v || v === val) return;
                        const next = [...slots];
                        next[i] = /^\d+$/.test(v) ? v + 'px' : v;
                        m.style({ [k]: next.join(' ') });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                    />
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </details>
  );
}
function Gradient() {
  const { t, style, selected, width, state, project } = useEditor();
  const css = resolve(selected!, project.widths, width, state);
  const [start, a] = useState('#3746d4'),
    [end, b] = useState('#8ed5ff'),
    [angle, turn] = useState('135');
  const [radial, set] = useState(false);
  const gradient =
    (radial ? 'radial-gradient(circle' : 'linear-gradient(' + angle + 'deg') +
    ', ' +
    start +
    ', ' +
    end +
    ')';
  return (
    <details>
      <summary>{t('Gradient layer', 'Слой градиента')}</summary>
      <div className="fields">
        <div className="row">
          <ColorPickerInput label={t('Start color', 'Начальный цвет')} value={start} onChange={a} />
          <div className="spacer" style={{ height: 24, backgroundImage: gradient }} />
          <ColorPickerInput label={t('End color', 'Конечный цвет')} value={end} onChange={b} />
        </div>
        <div className="row">
          <Choice
            value={radial ? 'radial' : 'linear'}
            aria-label={t('Gradient type', 'Вид градиента')}
            onChange={(next) => set(next === 'radial')}
          >
            <option value="linear">{t('Linear', 'Линейный')}</option>
            <option value="radial">{t('Radial', 'Радиальный')}</option>
          </Choice>
          {!radial && <input type="number" value={angle} onChange={(e) => turn(e.target.value)} />}
        </div>
        <Button
          onClick={() =>
            style(
              {
                backgroundImage: [gradient, css.backgroundImage].filter((v) => v && v !== 'none').join(', '),
              },
              false,
            )
          }
        >
          <Plus />
          {t('Add layer', 'Добавить слой')}
        </Button>
      </div>
    </details>
  );
}
