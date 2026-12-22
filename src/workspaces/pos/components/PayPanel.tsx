import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, CloudOff, Delete } from 'lucide-react';
import { Button, Kbd, Money } from '../../../design-system';
import type { PayMethod } from '../../../core/lib/payments';
import { quickTenders } from '../../../features/orders/components/queue/quickTenders';
import { t } from '../../../core/i18n';

/**
 * To'lov — o'ng panelning holati (oyna emas). Maket: docs/hamkor-2-maket.html, 4-ekran.
 * Naqd: tez summa yoki raqamlar → qaytim katta va yashil. Uch bosish: F4 → summa → Enter.
 * Klaviatura: raqamlar, Backspace, Enter — yopish, Esc — hisobga qaytish.
 * Olingan summa serverga yuborilmaydi — faqat qaytimni hisoblash uchun (pul summasi — server hisobi).
 */
export const PayPanel: React.FC<{
  title: string;
  total: number;
  ordersCount: number;
  methods: { value: PayMethod; label: string }[];
  method: PayMethod;
  onMethod: (m: PayMethod) => void;
  saving: boolean;
  offline: boolean;
  notice: string | null;
  onPay: () => void;
  onBack: () => void;
}> = ({ title, total, ordersCount, methods, method, onMethod, saving, offline, notice, onPay, onBack }) => {
  const [received, setReceived] = useState('');
  const cash = method === 'CASH';
  const got = Number(received) || 0;
  const short = cash && got > 0 && got < total;
  const change = cash && got > total ? got - total : 0;
  const canPay = total > 0 && !saving && !short;

  const keys = useRef({ canPay, onPay, onBack, cash });
  useEffect(() => {
    keys.current = { canPay, onPay, onBack, cash };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (k.canPay) k.onPay();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        k.onBack();
      } else if (k.cash && /^[0-9]$/.test(e.key)) {
        setReceived((s) => (s.length >= 9 ? s : (s + e.key).replace(/^0+/, '')));
      } else if (k.cash && e.key === 'Backspace') {
        setReceived((s) => s.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const press = (d: string) => setReceived((s) => (s.length >= 9 ? s : (s + d).replace(/^0+/, '')));
  const tenders = quickTenders(total);

  return (
    <aside className="bg-surface border-l border-edge flex flex-col min-h-0">
      <div className="px-5 pt-4 pb-3 border-b border-edge">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onBack} aria-label={t('k2.backToBill')} className="w-8 h-8 -ml-1.5 rounded-lg grid place-items-center text-muted hover:bg-field cursor-pointer">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-[22px] font-black text-ink tracking-tight">{title}</h2>
          <span className="ml-auto flex items-center gap-1.5 text-[12px] font-bold text-muted">
            <Kbd>Esc</Kbd> {t('k2.backToBill')}
          </span>
        </div>
        <div className="text-[12.5px] font-semibold text-muted mt-1">{t('k2.payOrders', { n: ordersCount })}</div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3.5 flex flex-col gap-3">
        <div className="flex items-baseline gap-2">
          <Money value={total} className="text-[36px] font-black text-ink tracking-tight leading-none" />
          <span className="text-[16px] font-bold text-muted">{t('ds.sum')}</span>
        </div>

        {offline && (
          <div className="flex items-start gap-2 rounded-xl bg-warning-soft text-warning-ink px-3 py-2 text-[12.5px] font-bold">
            <CloudOff className="w-4 h-4 shrink-0 mt-px" /> {t('k2.payOffline')}
          </div>
        )}
        {notice && (
          <div className="flex items-start gap-2 rounded-xl bg-danger-soft text-danger-ink px-3 py-2 text-[12.5px] font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-px" /> {notice}
          </div>
        )}

        <div role="radiogroup" aria-label={t('pay.method')} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(methods.length, 4)}, minmax(0,1fr))` }}>
          {methods.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={method === m.value}
              onClick={() => onMethod(m.value)}
              className={`h-11 rounded-xl border text-[13.5px] font-extrabold cursor-pointer transition ${
                method === m.value ? 'bg-ink text-white border-ink' : 'bg-surface text-ink border-edge-strong hover:bg-field'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {cash && (
          <>
            <div className="flex items-center justify-between rounded-xl border-2 border-ink h-[52px] px-3.5">
              <span className="text-[12.5px] font-bold text-muted">{t('k2.received')}</span>
              <Money value={got || total} className={`text-[22px] font-black ${got ? 'text-ink' : 'text-subtle'}`} />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[total, ...tenders].slice(0, 3).map((v, i) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setReceived(String(v))}
                  className={`h-9 rounded-lg text-[13px] font-extrabold cursor-pointer transition ${
                    got === v ? 'bg-brand-soft text-brand outline outline-[1.5px] outline-brand-dark' : 'bg-field text-ink hover:bg-edge-strong'
                  }`}
                >
                  {i === 0 ? t('k2.exact') : <Money value={v} />}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'].map((d) => (
                <button key={d} type="button" onClick={() => press(d)} className="h-11 rounded-xl border border-edge-strong bg-surface text-[18px] font-extrabold text-ink hover:bg-field cursor-pointer">
                  {d}
                </button>
              ))}
              <button type="button" aria-label={t('k2.erase')} onClick={() => setReceived((s) => s.slice(0, -1))} className="h-11 rounded-xl border border-edge-strong bg-surface grid place-items-center text-ink hover:bg-field cursor-pointer">
                <Delete className="w-5 h-5" />
              </button>
            </div>
            <div className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 ${short ? 'bg-danger-soft' : 'bg-success-soft'}`}>
              <span className={`text-[13px] font-extrabold ${short ? 'text-danger-ink' : 'text-success-ink'}`}>{short ? t('k2.short') : t('k2.change')}</span>
              <Money value={short ? total - got : change} className={`text-[24px] font-black ${short ? 'text-danger-ink' : 'text-success-ink'}`} />
            </div>
          </>
        )}
      </div>

      <div className="px-5 pb-4 pt-2">
        <Button size="xl" block loading={saving} disabled={!canPay} onClick={onPay}>
          {offline ? t('k2.payQueue') : t('k2.payClose')} <Kbd dark>Enter</Kbd>
        </Button>
      </div>
    </aside>
  );
};
