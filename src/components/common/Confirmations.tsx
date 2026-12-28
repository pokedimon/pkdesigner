import { useCallback, useState, type ReactNode } from 'react';
import { TriangleAlert, ShieldCheck } from 'lucide-react';
import { ConfirmationContext, type Confirmation } from '../../context/confirmation';
import type { Translate } from '../../context/useEditor';
import { Button, Modal } from './UI';

type Pending = Confirmation & { resolve: (value: boolean) => void };
export function Confirmations({ children, t }: { children: ReactNode; t: Translate }) {
  const [queue, set] = useState<Pending[]>([]);
  const request = useCallback(
    (options: Confirmation) => new Promise<boolean>((resolve) => set((q) => [...q, { ...options, resolve }])),
    [],
  );
  const current = queue[0];
  const finish = (answer: boolean) => {
    set((q) => q.slice(1));
    current.resolve(answer);
  };
  return (
    <ConfirmationContext.Provider value={request}>
      {children}
      {current && (
        <Modal title={current.title} close={() => finish(false)} alert>
          <div className={'confirmDetail' + (current.danger ? ' risky' : '')}>
            <div>{current.danger ? <TriangleAlert /> : <ShieldCheck />}</div>
            <p id="confirmation-detail">{current.detail}</p>
          </div>
          <div className="confirmActions">
            <Button data-initial-focus onClick={() => finish(false)}>
              {t('Cancel', 'Отмена')}
            </Button>
            <Button className={current.danger ? 'destructive' : 'primary'} onClick={() => finish(true)}>
              {current.action}
            </Button>
          </div>
        </Modal>
      )}
    </ConfirmationContext.Provider>
  );
}
