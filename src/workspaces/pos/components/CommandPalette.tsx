import React, { useMemo, useState } from 'react';
import { AlertTriangle, Search } from 'lucide-react';
import { Kbd, Money } from '../../../design-system';
import { isConfigurable } from '../../../features/orders/components/ProductConfigSheet';
import type { CatalogProduct } from '../../../features/orders/utils/posCart';
import { mergeLines, parseCommand } from '../lib/parseCommand';
import type { ParsedLine } from '../lib/parseCommand';
import { t } from '../../../core/i18n';

/**
 * F2 — tez kiritish: «3 osh 2 choy non». Enter — tanlangan stolga (oyna sariq «yuborilmagan» ro'yxat bilan ochiladi,
 * oshxonaga keyingi Enter bilan ketadi — xato qilish qiyin). Tab — variant, ↑↓ — qator, Esc — yopish.
 */
export const CommandPalette: React.FC<{
  products: CatalogProduct[];
  targetLabel: string | null;
  onClose: () => void;
  onSubmit: (lines: { product: CatalogProduct; qty: number }[]) => void;
}> = ({ products, targetLabel, onClose, onSubmit }) => {
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  /** Qator → tanlangan muqobil indeksi (Tab bilan aylanadi) */
  const [alt, setAlt] = useState<Record<number, number>>({});

  const lines: ParsedLine<CatalogProduct>[] = useMemo(() => mergeLines(parseCommand(text, products)), [text, products]);
  const chosen = lines.map((l, i) => {
    const opts = l.product ? [l.product, ...l.alternatives] : [];
    return { ...l, pick: opts.length ? opts[(alt[i] ?? 0) % opts.length] : null };
  });
  const ok = chosen.filter((l) => l.pick && !isConfigurable(l.pick));
  const total = ok.reduce((s, l) => s + (l.pick!.price || 0) * l.qty, 0);

  const submit = () => {
    if (!targetLabel || ok.length === 0) return;
    onSubmit(ok.map((l) => ({ product: l.pick!, qty: l.qty })));
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, Math.min(lines.length - 1, a + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (e.key === 'Tab') {
      e.preventDefault();
      setAlt((m) => ({ ...m, [active]: (m[active] ?? 0) + 1 }));
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-ink/40 flex justify-center pt-16" onMouseDown={onClose}>
      <div className="w-[680px] max-w-[94vw] h-fit bg-surface rounded-3xl shadow-pop overflow-hidden" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label={t('k2.cmdTitle')}>
        <div className="flex items-center gap-3 px-5 py-4 border-b border-edge">
          <Search className="w-5 h-5 text-muted" />
          <input
            autoFocus
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setAlt({});
              setActive(0);
            }}
            onKeyDown={onKey}
            placeholder={t('k2.cmdPlaceholder')}
            className="flex-1 bg-transparent outline-none text-[20px] font-bold text-ink placeholder:text-subtle placeholder:font-semibold"
          />
          <span className={`h-7 px-2.5 rounded-lg text-[13px] font-extrabold inline-flex items-center ${targetLabel ? 'bg-info-soft text-info' : 'bg-warning-soft text-warning-ink'}`}>
            {targetLabel ? `→ ${targetLabel}` : t('k2.cmdNoTable')}
          </span>
        </div>

        <div className="px-3 py-2 max-h-[46vh] overflow-y-auto">
          {lines.length === 0 ? (
            <div className="px-3 py-6 text-[14px] text-muted font-semibold">{t('k2.cmdHint')}</div>
          ) : (
            chosen.map((l, i) => {
              const cfg = l.pick && isConfigurable(l.pick);
              const others = l.product ? [l.product, ...l.alternatives].filter((p) => p !== l.pick) : [];
              return (
                <div key={i} className={`flex items-center gap-3.5 px-3 py-2.5 rounded-xl ${i === active ? 'bg-brand-soft' : ''}`} onMouseEnter={() => setActive(i)}>
                  <span className={`w-10 h-8 rounded-lg grid place-items-center font-black text-[14px] ${l.pick ? 'bg-ink text-white' : 'bg-field text-muted'}`}>{l.qty}×</span>
                  <div className="flex-1 min-w-0">
                    <div className={`text-[16px] font-bold truncate ${l.pick ? 'text-ink' : 'text-danger-ink'}`}>
                      {l.pick ? l.pick.name : t('k2.cmdNotFound', { q: l.query })}
                    </div>
                    {cfg ? (
                      <div className="text-[12px] font-semibold text-warning-ink flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> {t('k2.cmdConfigurable')}
                      </div>
                    ) : others.length > 0 ? (
                      <div className="text-[12px] font-semibold text-muted truncate">Tab — {others.map((p) => p.name).join(' · ')}</div>
                    ) : null}
                  </div>
                  {l.pick && !cfg && <Money value={(l.pick.price || 0) * l.qty} className="text-[16px] font-extrabold text-ink" />}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-4 px-5 py-3 bg-canvas border-t border-edge text-[12.5px] font-bold text-muted">
          <span className="flex items-center gap-1.5">
            <Kbd>Enter</Kbd> {t('k2.cmdEnter')} {ok.length > 0 && <Money value={total} className="text-ink" />}
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>Tab</Kbd> {t('k2.cmdVariant')}
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>↑↓</Kbd> {t('k2.cmdSelect')}
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <Kbd>Esc</Kbd> {t('common.close')}
          </span>
        </div>
      </div>
    </div>
  );
};
