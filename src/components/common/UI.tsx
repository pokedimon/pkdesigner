import { useLayoutEffect, useId, useState, useRef, type ComponentProps, type ReactNode } from 'react';
import { X, ChevronDown, Check, CloudAlert, CloudUpload } from 'lucide-react';
import type { Translate } from '../../context/useEditor';
export function Button({ title, children, className = '', ...props }: ComponentProps<'button'>) {
  return (
    <button type="button" className={'btn ' + className} aria-label={title} {...props}>
      {children}
    </button>
  );
}
export function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden>
      <rect width="32" height="32" rx="9" fill="#4355ee" />
      <path d="M7 25V7h10a6 6 0 0 1 0 12h-5v6zm5-11h5a1 1 0 1 0 0-2h-5z" fill="white" />
      <path d="M17 21h6l3 4h-6z" fill="white" />
    </svg>
  );
}
export function Modal({
  title,
  close,
  children,
  alert = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  alert?: boolean;
}) {
  const titleId = useId();
  const [warning, warn] = useState('');
  const invalid = useRef<HTMLInputElement | null>(null);
  const ru = document.documentElement.lang === 'ru';
  const reset = () => {
    invalid.current?.removeAttribute('aria-invalid');
    invalid.current = null;
    warn('');
  };
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLElement>('[data-initial-focus],input[autofocus]')?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      role={alert ? 'alertdialog' : undefined}
      aria-describedby={alert ? 'confirmation-detail' : undefined}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      onInputCapture={reset}
      onInvalidCapture={(e) => {
        e.preventDefault();
        if (!(e.target instanceof HTMLInputElement) || invalid.current) return;
        invalid.current = e.target;
        const field = e.target;
        field.setAttribute('aria-invalid', 'true');
        field.focus();
        const kind = field.validity;
        warn(
          kind.valueMissing
            ? ru
              ? 'Заполните обязательное поле.'
              : 'Fill in the required field.'
            : kind.patternMismatch
              ? ru
                ? 'Проверьте формат значения.'
                : 'Check the required format.'
              : ru
                ? 'Проверьте значение поля.'
                : 'Check the field value.',
        );
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogBody">
        <div className="line">
          <h2 id={titleId}>{title}</h2>
          <Button title={document.documentElement.lang === 'ru' ? 'Закрыть' : 'Close'} onClick={close}>
            <X />
          </Button>
        </div>
        {children}
        {warning && (
          <p className="validationNote" role="alert">
            {warning}
          </p>
        )}
      </div>
    </dialog>
  );
}
export function Section({
  name,
  children,
  open = false,
}: {
  name: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details className="section" open={open}>
      <summary>
        {name}
        <ChevronDown size={14} />
      </summary>
      <div className="fields">{children}</div>
    </details>
  );
}
export function Status({ status, t, save }: { status: string; t: Translate; save: () => void }) {
  const ok = status === 'saved',
    busy = status === 'saving';
  const label = ok
    ? t('Saved', 'Сохранено')
    : busy
      ? t('Saving…', 'Сохранение…')
      : status === 'conflict'
        ? t(
            'Another tab saved changes. Export JSON before reloading.',
            'Другая вкладка изменила данные. Экспортируйте JSON до перезагрузки.',
          )
        : t('Save failed. Retry', 'Ошибка записи. Повторить');
  return (
    <Button
      className={ok || busy ? 'muted save' : 'danger saveError'}
      title={label + ' (Ctrl+S)'}
      onClick={save}
    >
      {ok ? <Check /> : busy ? <CloudUpload /> : <CloudAlert />}
      <span>{label}</span>
    </Button>
  );
}
export function TextDialog({
  title,
  value = '',
  submit,
  close,
  t,
}: {
  title: string;
  value?: string;
  submit: (v: string) => void;
  close: () => void;
  t: Translate;
}) {
  return (
    <Modal title={title} close={close}>
      <form
        className="fields"
        onSubmit={(e) => {
          e.preventDefault();
          const v = String(new FormData(e.currentTarget).get('name')).trim();
          if (v) {
            submit(v);
            close();
          }
        }}
      >
        <input
          name="name"
          required
          autoFocus
          aria-label={title}
          defaultValue={value}
          onFocus={(e) => e.target.select()}
        />
        <button className="btn primary">{t('Confirm', 'Подтвердить')}</button>
      </form>
    </Modal>
  );
}
