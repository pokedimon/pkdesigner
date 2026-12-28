import { createContext, useContext } from 'react';
export type Confirmation = { title: string; detail: string; action: string; danger?: boolean };
export const ConfirmationContext = createContext<(request: Confirmation) => Promise<boolean>>(
  async () => false,
);
export const useConfirm = () => useContext(ConfirmationContext);
