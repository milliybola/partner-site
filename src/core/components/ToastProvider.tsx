import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { CheckCircle, XCircle, Info, X, Undo2 } from 'lucide-react';
import { t as tr } from '../i18n';

interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info' | 'undo';
  message: string;
  /** «Qaytarish» (faqat type=undo) */
  onUndo?: () => void;
}

interface ToastContextValue {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  /**
   * Hamkor 2.0 qolipi: tasdiq oynasi o'rniga — amal darhol bajariladi, 5 soniya «Qaytarish» turadi.
   * Pulga ta'sir qiluvchi amallar uchun emas (ular sabab so'raydi).
   */
  undo: (message: string, onUndo: () => void) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};

let idCounter = 0;

const STYLES = {
  success: { icon: CheckCircle, iconBg: 'bg-brand-soft text-brand', border: 'border-edge' },
  error: { icon: XCircle, iconBg: 'bg-danger-soft text-danger', border: 'border-danger/20' },
  info: { icon: Info, iconBg: 'bg-info-soft text-info', border: 'border-edge' },
} as const;

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback((type: ToastItem['type'], message: string, onUndo?: () => void) => {
    const id = ++idCounter;
    setToasts((prev) => [...prev, { id, type, message, onUndo }]);
    setTimeout(() => remove(id), type === 'undo' ? 5000 : 6000);
  }, [remove]);

  const value = useMemo<ToastContextValue>(
    () => ({
      success: (m) => push('success', m),
      error: (m) => push('error', m),
      info: (m) => push('info', m),
      undo: (m, onUndo) => push('undo', m, onUndo),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed z-[200] flex flex-col gap-2 pointer-events-none left-4 right-4 bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+12px)] md:left-auto md:bottom-auto md:top-5 md:right-5 md:w-full md:max-w-sm">
        {toasts.map((t) => {
          if (t.type === 'undo')
            return (
              <div key={t.id} role="status" className="pointer-events-auto flex items-center gap-3 pl-4 pr-2 py-2 rounded-2xl bg-ink text-white shadow-pop animate-slide-up">
                <p className="flex-1 text-sm font-semibold leading-snug">{t.message}</p>
                <button
                  type="button"
                  onClick={() => {
                    remove(t.id);
                    t.onUndo?.();
                  }}
                  className="h-10 px-3 rounded-xl text-brand font-extrabold text-sm inline-flex items-center gap-1.5 hover:bg-white/10 cursor-pointer shrink-0"
                >
                  <Undo2 className="w-4 h-4" />
                  {tr('ds.undo')}
                </button>
              </div>
            );
          const s = STYLES[t.type];
          const Icon = s.icon;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl bg-surface border ${s.border} shadow-pop animate-slide-up`}
            >
              <span className={`p-2 rounded-xl shrink-0 ${s.iconBg}`}>
                <Icon className="w-4.5 h-4.5" />
              </span>
              <p className="flex-1 text-sm text-ink font-medium leading-snug pt-1">{t.message}</p>
              <button
                onClick={() => remove(t.id)}
                className="p-1 rounded-lg text-muted hover:text-ink hover:bg-overlay transition shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};
