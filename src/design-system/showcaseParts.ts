import { useState } from 'react';
import { useToast } from '../core/components/ToastProvider';
import { t } from '../core/i18n';

export * from './index';

/** Ko'rgazma: «Qaytarish» qolipi — amal darhol, 5 soniya qaytarish */
export const useUndoDemo = () => {
  const toast = useToast();
  const [on, setOn] = useState(false);
  return {
    on,
    run: () => {
      setOn((v) => !v);
      toast.undo(t('ds.undoDone'), () => setOn((v) => !v));
    },
  };
};
