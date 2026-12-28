import { lazy, Suspense, useState } from 'react';
import { createPortal } from 'react-dom';

const ColorDialog = lazy(() => import('./ColorDialog'));

export function ColorPickerInput({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  const [initial, show] = useState('');
  return (
    <>
      <button
        type="button"
        className="swatch"
        style={{ backgroundColor: value || 'transparent' }}
        aria-label={label}
        aria-haspopup="dialog"
        value={value}
        onClick={(e) => {
          const rgb = getComputedStyle(e.currentTarget).backgroundColor.match(/[\d.]+/g);
          const hex =
            rgb
              ?.slice(0, 3)
              .map((v) => Number(v).toString(16).padStart(2, '0'))
              .join('') || '';
          show(/^[\da-f]{6}$/.test(hex) && rgb?.[3] !== '0' ? '#' + hex : '#ffffff');
        }}
      />
      {initial &&
        createPortal(
          <Suspense fallback={null}>
            <ColorDialog initial={initial} close={() => show('')} apply={onChange} />
          </Suspense>,
          document.body,
        )}
    </>
  );
}
