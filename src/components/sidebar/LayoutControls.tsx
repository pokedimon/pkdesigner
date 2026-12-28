import {
  ArrowDown,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  Columns2,
  LayoutGrid,
  Square,
  Plus,
  Minus,
} from 'lucide-react';
import type { ElementStyles } from '../../types/editor';
import { useEditor } from '../../context/useEditor';
import { Button } from '../common/UI';

function countTracks(value = '') {
  const repeat = value.match(/^repeat\(\s*(\d+)/);
  if (repeat) return Number(repeat[1]);
  if (!value || value === 'none') return 1;
  return value.trim().split(/\s+(?![^(]*\))/).length;
}

function Tracks({ axis, css }: { axis: 'columns' | 'rows'; css: ElementStyles }) {
  const { t, style } = useEditor();
  const columns = axis === 'columns';
  const property = columns ? 'gridTemplateColumns' : 'gridTemplateRows';
  const count = countTracks(css[property]);
  const change = (n: number) => style({ [property]: 'repeat(' + n + ', minmax(0, 1fr))' }, false);
  return (
    <div className="trackCount">
      <small>{columns ? t('Columns', 'Столбцы') : t('Rows', 'Строки')}</small>
      <div className="row">
        <Button
          title={columns ? t('Remove column', 'Убрать столбец') : t('Remove row', 'Убрать строку')}
          disabled={count <= 1}
          onClick={() => change(count - 1)}
        >
          <Minus />
        </Button>
        <b>{count}</b>
        <Button
          title={columns ? t('Add column', 'Добавить столбец') : t('Add row', 'Добавить строку')}
          disabled={count >= 12}
          onClick={() => change(count + 1)}
        >
          <Plus />
        </Button>
      </div>
    </div>
  );
}

export function LayoutControls({ css }: { css: ElementStyles }) {
  const { style, t } = useEditor();
  const flex = css.display?.includes('flex');
  const grid = css.display === 'grid';
  const column = css.flexDirection?.startsWith('column');
  const reverse = css.flexDirection?.endsWith('reverse');
  const positions = ['start', 'center', 'end'];
  const rows = Math.min(12, countTracks(css.gridTemplateRows));
  const cols = Math.min(12, countTracks(css.gridTemplateColumns));
  return (
    <div className="layoutControls">
      <div className="segment">
        {(
          [
            ['block', Square, t('Block', 'Блок')],
            ['flex', Columns2, 'Flex'],
            ['grid', LayoutGrid, t('Grid', 'Сетка')],
          ] as const
        ).map(([display, Icon, name]) => (
          <Button
            key={display}
            className={(css.display ?? 'block') === display ? 'chosen' : ''}
            onClick={() =>
              style(
                {
                  display,
                  ...(display === 'grid' && !css.gridTemplateColumns
                    ? { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }
                    : {}),
                },
                false,
              )
            }
          >
            <Icon />
            {name}
          </Button>
        ))}
      </div>
      {flex && (
        <div className="alignTools">
          <div className="alignMatrix" role="group" aria-label={t('Alignment', 'Выравнивание')}>
            {Array.from({ length: 9 }, (_, i) => {
              const x = i % 3,
                y = Math.floor(i / 3);
              const main = column ? y : x;
              const alignItems = positions[column ? x : y];
              const mainValue = positions[reverse ? 2 - main : main];
              const justifyContent = reverse && mainValue !== 'center' ? 'flex-' + mainValue : mainValue;
              const current = css.justifyContent ?? 'flex-start';
              const active =
                css.alignItems?.replace('flex-', '') === alignItems &&
                (reverse ? current === justifyContent : current.replace('flex-', '') === justifyContent);
              return (
                <button
                  key={i}
                  aria-pressed={active}
                  aria-label={t(
                    ['Top', 'Middle', 'Bottom'][y] + ' · ' + ['Left', 'Center', 'Right'][x],
                    ['Верх', 'Середина', 'Низ'][y] + ' · ' + ['Слева', 'По центру', 'Справа'][x],
                  )}
                  onClick={() => style({ alignItems, justifyContent }, false)}
                >
                  <span />
                </button>
              );
            })}
          </div>
          <div className="directions">
            <small>{t('Direction', 'Направление')}</small>
            <div className="row">
              {(['row', 'column', 'row-reverse', 'column-reverse'] as const).map((value, i) => {
                const Icon = [ArrowRight, ArrowDown, ArrowLeft, ArrowUp][i];
                return (
                  <Button
                    key={value}
                    title={t(
                      ['Row', 'Column', 'Reverse row', 'Reverse column'][i],
                      ['В строку', 'В столбец', 'Справа налево', 'Снизу вверх'][i],
                    )}
                    className={(css.flexDirection ?? 'row') === value ? 'active' : ''}
                    onClick={() => style({ flexDirection: value }, false)}
                  >
                    <Icon />
                  </Button>
                );
              })}
            </div>
            <label className="row">
              <input
                type="checkbox"
                checked={css.flexWrap === 'wrap'}
                onChange={(e) => style({ flexWrap: e.target.checked ? 'wrap' : 'nowrap' }, false)}
              />
              {t('Wrap', 'Перенос')}
            </label>
          </div>
        </div>
      )}
      {grid && (
        <>
          <div className="gridMap" style={{ gridTemplateColumns: 'repeat(' + cols + ',1fr)' }}>
            {Array.from({ length: rows * cols }, (_, i) => (
              <span key={i} />
            ))}
          </div>
          <div className="line">
            <Tracks axis="columns" css={css} />
            <Tracks axis="rows" css={css} />
          </div>
        </>
      )}
    </div>
  );
}
