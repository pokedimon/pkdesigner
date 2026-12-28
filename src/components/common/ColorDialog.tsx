import { useState, type PointerEvent } from 'react';
import { useEditor } from '../../context/useEditor';
import { Button, Modal } from './UI';
import './palette.css';

const swatches = [
  '#ffffff',
  '#d3d9e3',
  '#667085',
  '#131827',
  '#e94254',
  '#ff762e',
  '#f9c743',
  '#27b275',
  '#15b9b1',
  '#178ce3',
  '#5554de',
  '#984ee8',
];
function toRgb(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}
function toHsv(hex: string) {
  const [r, g, b] = toRgb(hex),
    value = Math.max(r, g, b),
    delta = value - Math.min(r, g, b);
  const angle =
    delta === 0 ? 0 : value === r ? (g - b) / delta : value === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
  return { hue: (angle * 60 + 360) % 360, saturation: value ? delta / value : 0, value };
}
function toHex({ hue, saturation, value }: ReturnType<typeof toHsv>) {
  const channel = (n: number) => {
    const k = (n + hue / 60) % 6;
    return Math.round(255 * value * (1 - saturation * Math.max(0, Math.min(k, 4 - k, 1))))
      .toString(16)
      .padStart(2, '0');
  };
  return '#' + channel(5) + channel(3) + channel(1);
}
export default function ColorDialog({
  initial,
  close,
  apply,
}: {
  initial: string;
  close: () => void;
  apply: (v: string) => void;
}) {
  const { t, project } = useEditor();
  const [hsv, set] = useState(() => toHsv(initial)),
    [draft, edit] = useState(initial);
  const valid = /^#[\da-f]{6}$/i.test(draft);
  const color = toHex(hsv);
  const colors = Array.from(
    new Set([...(project.kit ?? []).flatMap((i) => (i.kind === 'color' ? [i.value] : [])), ...swatches]),
  );
  function pick(text: string) {
    const hex = text && !text.startsWith('#') ? '#' + text : text;
    edit(hex);
    if (/^#[\da-f]{6}$/i.test(hex)) set(toHsv(hex));
  }
  function change(update: Partial<typeof hsv>) {
    const next = { ...hsv, ...update };
    set(next);
    edit(toHex(next));
  }
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  function point(e: PointerEvent<HTMLDivElement>) {
    const bounds = e.currentTarget.getBoundingClientRect();
    change({
      saturation: clamp((e.clientX - bounds.left) / bounds.width),
      value: clamp(1 - (e.clientY - bounds.top) / bounds.height),
    });
  }
  return (
    <Modal title={t('Pick a color', 'Выбор цвета')} close={close}>
      <form
        className="paletteForm"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (valid) {
            apply(color);
            close();
          }
        }}
      >
        <div
          className="colorArea"
          style={{ backgroundColor: 'hsl(' + hsv.hue + ' 100% 50%)' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            point(e);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) point(e);
          }}
        >
          <i
            style={{ left: hsv.saturation * 100 + '%', top: (1 - hsv.value) * 100 + '%', background: color }}
          />
        </div>
        <input
          type="range"
          className="hueSlider"
          min={0}
          max={359}
          aria-label={t('Hue', 'Оттенок')}
          value={hsv.hue}
          onChange={(e) => change({ hue: +e.target.value })}
        />
        <div className="row colorValues">
          <div className="colorPair">
            <span style={{ background: initial }} />
            <span style={{ background: color }} />
          </div>
          <input
            data-initial-focus
            aria-label="HEX"
            autoComplete="off"
            maxLength={7}
            aria-invalid={!valid}
            value={draft}
            onFocus={(e) => e.target.select()}
            onChange={(e) => pick(e.target.value)}
          />
          <Button onClick={() => pick(initial)}>{t('Reset', 'Сброс')}</Button>
        </div>
        <div className="paletteColors">
          {colors.map((hex) => (
            <button
              type="button"
              key={hex}
              style={{ backgroundColor: hex }}
              aria-label={hex}
              aria-pressed={hex === color}
              onClick={() => pick(hex)}
            />
          ))}
        </div>
        <div className="confirmActions">
          <Button onClick={close}>{t('Cancel', 'Отмена')}</Button>
          <button className="btn primary" disabled={!valid}>
            {t('Apply', 'Применить')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
