import React from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronRight } from 'lucide-react';
import { Card } from '../../core/ui';

/** Bosh sahifadagi "hozirgi holat" katakchasi: raqam + havola */
export const LiveTile: React.FC<{ label: string; value: number | string; to: string; tone?: 'gold' | 'warning' | 'success' | 'info'; pulse?: boolean }> = ({
  label,
  value,
  to,
  tone = 'info',
  pulse,
}) => {
  const bg = { gold: 'bg-gold-soft text-gold-ink', warning: 'bg-warning-soft text-warning-ink', success: 'bg-success-soft text-success-ink', info: 'bg-info-soft text-info' }[tone];
  return (
    <Link to={to} className={`rounded-2xl p-4 flex flex-col gap-1 transition hover:brightness-95 ${bg} ${pulse ? 'animate-new-order' : ''}`}>
      <span className="text-[13px] font-bold opacity-80">{label}</span>
      <span className="text-[30px] font-black tracking-tightest leading-none tabular-nums">{value}</span>
    </Link>
  );
};

/** Tez amal tugmasi (katta, barmoq uchun) */
export const QuickAction: React.FC<{ to: string; label: string; hint?: string; icon: LucideIcon }> = ({ to, label, hint, icon: Icon }) => (
  <Link to={to}>
    <Card interactive className="flex items-center gap-3 !p-3.5 h-full">
      <span className="w-11 h-11 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-extrabold text-ink truncate">{label}</span>
        {hint && <span className="block text-[12px] text-muted truncate">{hint}</span>}
      </span>
      <ArrowRight className="w-4 h-4 text-subtle shrink-0" />
    </Card>
  </Link>
);

export interface AttentionItem {
  id: string;
  text: string;
  hint?: string;
  to: string;
  tone: 'bad' | 'warn';
}

/**
 * Maket v1: bosh sahifada «Diqqat talab qiladi» — egasi kirishi bilan nima buzilganini ko'radi
 * (kecha yopilmagan smena, eskirgan buyurtmalar, qabul qilinmagan yangi buyurtma). Hammasi joyida bo'lsa — bitta yashil qator.
 */
export const AttentionCard: React.FC<{ items: AttentionItem[] }> = ({ items }) => (
  <Card padded={false} className="overflow-hidden">
    <div className="px-4 pt-3.5 pb-2 flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-wider text-subtle">
      <AlertTriangle className="w-4 h-4" /> Diqqat talab qiladi
    </div>
    {items.length === 0 ? (
      <div className="px-4 pb-4 flex items-center gap-2 text-[14px] font-semibold text-success-ink">
        <CheckCircle2 className="w-5 h-5" /> Hammasi joyida
      </div>
    ) : (
      <ul className="divide-y divide-edge">
        {items.map((it) => (
          <li key={it.id}>
            <Link to={it.to} className="flex items-center gap-3 px-4 py-3 transition hover:bg-field">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${it.tone === 'bad' ? 'bg-danger' : 'bg-warning'}`} />
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-bold text-ink">{it.text}</span>
                {it.hint && <span className="block text-[12.5px] text-muted">{it.hint}</span>}
              </span>
              <ChevronRight className="w-4 h-4 text-subtle" />
            </Link>
          </li>
        ))}
      </ul>
    )}
  </Card>
);
