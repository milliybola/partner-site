/**
 * Hamkor 2.0 dizayn tizimining qo'shimcha bloklari. Asosiylari (Button, Card, Badge, Sheet…) — `core/ui`,
 * `design-system/index.ts` ikkalasini bitta joydan beradi. Yangi ekranlar faqat shu yerdan import qiladi.
 */
import React from 'react';
import { Clock, Lock, WifiOff } from 'lucide-react';
import { Badge, EmptyState, ErrorState, SkeletonList } from '../core/ui';
import { statusLabel, statusTone } from '../features/orders/utils/status';
import { t } from '../core/i18n';
import { TONE_CLASS, elapsedTone } from './tokens';
import type { ElapsedKind } from './tokens';

/* ---------------------------------------------------------------- Kbd */
/** Klaviatura belgisi — faqat kompyuterda (teginish ekranida ma'nosiz) */
export const Kbd: React.FC<{ children: React.ReactNode; className?: string; dark?: boolean }> = ({ children, className = '', dark }) => (
  <kbd
    className={`hidden md:inline-flex items-center h-5 px-1.5 rounded-md border border-b-2 font-mono text-[11px] font-bold leading-none ${
      dark ? 'border-black/20 bg-white/60 text-ink' : 'border-edge-strong bg-surface text-muted'
    } ${className}`}
  >
    {children}
  </kbd>
);

/* -------------------------------------------------------------- Money */
const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU').replace(/\u00a0/g, ' ');

/**
 * Har qanday summa: «1 284 000 so'm». Manfiy — qizil. `pending` — server tasdiqlamagan summa
 * («hisoblanmoqda»): pul hech qachon taxminiy ko'rinmaydi (1-tamoyil).
 */
export const Money: React.FC<{
  value: number | string | null | undefined;
  currency?: boolean;
  signed?: boolean;
  pending?: boolean;
  className?: string;
}> = ({ value, currency = false, signed, pending, className = '' }) => {
  if (pending) return <span className={`text-muted ${className}`}>{t('ds.calculating')}</span>;
  const n = Number(value) || 0;
  const neg = n < 0;
  return (
    <span className={`tabular-nums whitespace-nowrap ${neg ? 'text-danger-ink' : ''} ${className}`}>
      {neg ? '−' : signed && n > 0 ? '+' : ''}
      {fmt(Math.abs(n))}
      {currency && <span className="ml-1 text-[0.6em] font-bold text-muted">{t('ds.sum')}</span>}
    </span>
  );
};

/* -------------------------------------------------------- StatusBadge */
/** Buyurtma holati — yagona til (features/orders/utils/status.ts): bitta nom, bitta rang */
export const StatusBadge: React.FC<{ status?: string | null; className?: string }> = ({ status, className }) => (
  <Badge tone={statusTone(status || undefined)} className={className}>
    {statusLabel(status || undefined)}
  </Badge>
);

/* ------------------------------------------------------------ Elapsed */
/** O'tgan vaqt, chegaralar `tokens.ELAPSED` dan: yashil → sariq → qizil */
export const Elapsed: React.FC<{ minutes: number; kind: ElapsedKind; className?: string; icon?: boolean }> = ({
  minutes,
  kind,
  className = '',
  icon = true,
}) => {
  const tone = elapsedTone(minutes, kind);
  return (
    <span className={`inline-flex items-center gap-1 font-extrabold tabular-nums ${TONE_CLASS[tone].text} ${className}`}>
      {icon && <Clock className="w-3.5 h-3.5" />}
      {minutes >= 600 ? t('ds.stale') : t('ds.minutes', { n: minutes })}
    </span>
  );
};

/* ---------------------------------------------------------- StateView */
export type ViewState = 'loading' | 'empty' | 'error' | 'offline' | 'noAccess';

/**
 * Har ekranning 5 majburiy holati bitta komponentda. Xato va bo'sh holatda — keyingi qadam tugmasi;
 * oflayn — sokin (xato emas); ruxsat yo'q — kim qila olishi.
 */
export const StateView: React.FC<{
  state: ViewState;
  title?: string;
  text?: React.ReactNode;
  action?: React.ReactNode;
  error?: unknown;
  onRetry?: () => void;
  className?: string;
}> = ({ state, title, text, action, error, onRetry, className = '' }) => {
  if (state === 'loading') return <SkeletonList rows={4} className={className} />;
  if (state === 'error') return <ErrorState title={title} error={error} message={typeof text === 'string' ? text : undefined} onRetry={onRetry} className={className} />;
  if (state === 'empty') return <EmptyState title={title || t('ds.empty')} description={text} action={action} className={className} />;
  const offline = state === 'offline';
  return (
    <div className={`flex flex-col items-center justify-center text-center gap-2 py-10 px-6 ${className}`}>
      <span className={`w-12 h-12 rounded-2xl flex items-center justify-center ${offline ? 'bg-warning-soft text-warning-ink' : 'bg-field text-muted'}`}>
        {offline ? <WifiOff className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
      </span>
      <div className="text-[15px] font-extrabold text-ink">{title || (offline ? t('ds.offline') : t('ds.noAccess'))}</div>
      {text && <div className="text-[13px] text-muted max-w-sm">{text}</div>}
      {action}
    </div>
  );
};
