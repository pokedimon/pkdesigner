import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { choiceKey, closeChoices, openChoices } from '../../export/choices.js';

type Option = { value?: string; disabled?: boolean; children: ReactNode };
type Props = {
  children: ReactNode;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  'aria-label'?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
};

export function Choice({
  children,
  value,
  defaultValue,
  onChange,
  name,
  required,
  disabled,
  className = '',
  'aria-label': label,
}: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const [picked, setPicked] = useState(defaultValue);
  const items = Children.toArray(children).flatMap((child) => {
    if (!isValidElement<Option>(child)) return [];
    const text = Children.toArray(child.props.children).join('');
    return [{ label: text, value: child.props.value ?? text, disabled: child.props.disabled }];
  });
  const selected = value ?? picked ?? items[0]?.value ?? '';
  const display = items.find((v) => v.value === selected)?.label ?? items[0]?.label;
  useEffect(() => {
    const anchor = button.current;
    return () => closeChoices(anchor);
  }, [selected, disabled]);
  function open(key = '') {
    openChoices(
      button.current!,
      items,
      selected,
      (next: string) => {
        if (value === undefined) setPicked(next);
        if (next !== selected) onChange?.(next);
      },
      key,
    );
  }
  return (
    <>
      <button
        type="button"
        className={'pk-choice ' + className}
        ref={button}
        role="combobox"
        aria-expanded="false"
        aria-haspopup="listbox"
        aria-label={label}
        disabled={disabled}
        aria-required={required}
        value={selected}
        onClick={() => open()}
        onKeyDown={(e) => {
          if (choiceKey(e)) {
            e.preventDefault();
            open(e.key);
          }
        }}
      >
        <span>{display || '—'}</span>
      </button>
      {name && <input type="hidden" name={name} value={selected} disabled={disabled} />}
    </>
  );
}
