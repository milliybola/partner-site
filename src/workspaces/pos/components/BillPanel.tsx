import React from 'react';
import { CloudOff, CreditCard, ExternalLink, Lock, Minus, Plus, Send } from 'lucide-react';
import { Button, Elapsed, Kbd, Money, StateView, StatusBadge } from '../../../design-system';
import type { TableModel } from '../../../features/tables/services/tablesApi';
import { useTableBill } from '../../../features/tables/lib/useTableBill';
import { printReceipt } from '../../../features/orders/utils/printing';
import { useToast } from '../../../core/components/ToastProvider';
import { getErrorMessage } from '../../../core/lib/errors';
import type { PendingLine } from '../lib/useSendToKitchen';
import { PayPanel } from './PayPanel';
import { t } from '../../../core/i18n';

/**
 * O'ng panel: tanlangan stol hisobi — kassa sahifadan chiqmaydi (maket 2–4-ekranlar).
 *  - Yuborilgan taomlar 🔒 bilan; yangi (yuborilmagan) taomlar sariq blokda, «Oshxonaga yuborish» (Enter).
 *  - To'lov — shu panelning holati (PayPanel). Hisob va to'lov mantig'i eski «Hisob» oynasi bilan bitta (useTableBill).
 *  - Variant, chegirma, bo'lib to'lash, olib tashlash — hozircha eski stol oynasida («Hisobni ochish»).
 */
export const BillPanel: React.FC<{
  table: TableModel | null;
  minutes: number;
  pending: PendingLine[];
  sending: boolean;
  payMode: boolean;
  onPendingQty: (productUuid: string, qty: number) => void;
  onSend: () => void;
  onAdd: () => void;
  onPayMode: (on: boolean) => void;
  onOpenOld: () => void;
  onChanged: () => void;
}> = ({ table, minutes, pending, sending, payMode, onPendingQty, onSend, onAdd, onPayMode, onOpenOld, onChanged }) => {
  const toast = useToast();
  const order = table?.current_order ?? null;
  const tb = useTableBill(order ? table : null, { onChanged, onClose: () => onPayMode(false) });

  if (!table) {
    return (
      <aside className="bg-surface border-l border-edge flex items-center justify-center p-6">
        <StateView state="empty" title={t('k2.pickTable')} text={t('k2.pickTableHint')} />
      </aside>
    );
  }

  const label = t('table.n', { n: table.table_number });
  const pendingCount = pending.reduce((s, l) => s + l.qty, 0);
  const pendingSum = pending.reduce((s, l) => s + (l.product.price || 0) * l.qty, 0);
  const canPay = tb.dueCount > 0 && pending.length === 0;

  if (payMode && canPay) {
    return (
      <PayPanel
        title={t('k2.payTitle', { n: label })}
        total={tb.selectedTotal}
        ordersCount={tb.pickedCount}
        methods={tb.payMethods}
        method={tb.method}
        onMethod={tb.setMethod}
        saving={tb.saving}
        offline={tb.offline}
        notice={tb.notice}
        onBack={() => onPayMode(false)}
        onPay={async () => {
          const r = await tb.pay();
          if (!r.done) return;
          // Bitta buyurtma — mijoz cheki (eski stol oynasi bilan bir xil); bir nechtasi — «Hisobni ochish»dan
          if (r.paid.length === 1) printReceipt(r.paid[0], true).catch((e) => toast.error(getErrorMessage(e, t('tom.paidPrintFail'))));
          onPayMode(false);
        }}
      />
    );
  }

  const lines = (tb.bill?.orders ?? [])
    .filter((o) => !o.is_paid && !tb.queuedSet.has(o.uuid))
    .flatMap((o) => o.items.map((it, i) => ({ key: `${o.uuid}-${i}`, ...it })));

  return (
    <aside className="bg-surface border-l border-edge flex flex-col min-h-0">
      <div className="px-5 pt-4 pb-3 border-b border-edge">
        <div className="flex items-center gap-2.5">
          <h2 className="text-[24px] font-black text-ink tracking-tight">{label}</h2>
          {order && <StatusBadge status={order.status} />}
          {tb.offline && <CloudOff className="w-4 h-4 text-warning-ink" aria-label={t('ds.offline')} />}
        </div>
        <div className="text-[12.5px] font-semibold text-muted mt-1 flex items-center gap-1.5 flex-wrap">
          {table.hall_name && <span>{table.hall_name}</span>}
          {order?.waiter_name && <span>· {order.waiter_name}</span>}
          {order && (
            <>
              <span>·</span>
              <Elapsed minutes={minutes} kind="table" icon={false} />
            </>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-1">
        {order && tb.loading && !tb.bill ? (
          <StateView state="loading" className="pt-3" />
        ) : order && tb.error && !tb.bill ? (
          <StateView state="error" text={tb.error} onRetry={() => void tb.load()} />
        ) : (
          lines.map((l) => (
            <div key={l.key} className="flex items-center gap-3 py-2.5 border-b border-edge text-[14px]">
              <span className="w-9 font-extrabold text-muted tabular-nums">{l.quantity}×</span>
              <span className="flex-1 font-semibold text-ink min-w-0 truncate">
                {l.name}
                {l.free_quantity > 0 && <span className="ml-1.5 text-[11.5px] font-bold text-success-ink">+{l.free_quantity} {t('k2.gift')}</span>}
              </span>
              <Money value={l.line_total} className="font-extrabold text-ink" />
              <Lock className="w-3.5 h-3.5 text-subtle" aria-label={t('k2.locked')} />
            </div>
          ))
        )}

        {!order && pending.length === 0 && <StateView state="empty" title={t('k2.freeTable')} text={t('k2.freeTableHint')} />}

        {pending.length > 0 && (
          <div className="bg-brand-soft border-[1.5px] border-dashed border-brand-dark rounded-xl px-3 py-2 my-2.5">
            <div className="flex justify-between text-[11.5px] font-extrabold tracking-wide text-brand uppercase">
              <span>{t('k2.pendingTitle', { n: pendingCount })}</span>
              <Money value={pendingSum} />
            </div>
            {pending.map((l) => (
              <div key={l.product.uuid} className="flex items-center gap-2.5 py-2 border-b border-[#F6E3A1] last:border-0 text-[14px]">
                <span className="flex-1 font-semibold text-ink min-w-0 truncate">{l.product.name}</span>
                <div className="flex items-center h-8 rounded-lg border border-edge-strong bg-surface">
                  <button type="button" aria-label={t('k2.less')} onClick={() => onPendingQty(l.product.uuid, l.qty - 1)} className="w-8 h-full grid place-items-center cursor-pointer">
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center font-extrabold tabular-nums">{l.qty}</span>
                  <button type="button" aria-label={t('k2.more')} onClick={() => onPendingQty(l.product.uuid, l.qty + 1)} className="w-8 h-full grid place-items-center cursor-pointer">
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <Money value={(l.product.price || 0) * l.qty} className="w-[72px] text-right font-extrabold text-ink" />
              </div>
            ))}
          </div>
        )}
      </div>

      {tb.bill && order && (
        <div className="px-5 py-3 border-t border-edge">
          <div className="flex justify-between text-[13px] font-semibold text-muted py-0.5">
            <span>{t('k2.items')}</span>
            <Money value={tb.bill.bill.subtotal} />
          </div>
          {Number(tb.bill.bill.service_charge_amount) > 0 && (
            <div className="flex justify-between text-[13px] font-semibold text-muted py-0.5">
              <span>{t('k2.service')}</span>
              <Money value={tb.bill.bill.service_charge_amount} />
            </div>
          )}
          <div className="flex justify-between items-baseline mt-1.5">
            <span className="font-extrabold text-ink">{t('k2.toPay')}</span>
            <Money value={tb.dueTotal} className="text-[28px] font-black text-ink tracking-tight" />
          </div>
        </div>
      )}

      <div className="px-5 pb-4 pt-1 grid gap-2">
        {pending.length > 0 ? (
          <Button size="xl" block loading={sending} onClick={onSend} icon={<Send className="w-5 h-5" />}>
            {t('k2.send', { n: pendingCount })} <Kbd dark>Enter</Kbd>
          </Button>
        ) : (
          <Button size="xl" block onClick={onAdd} icon={<Plus className="w-5 h-5" />}>
            {order ? t('k2.addFood') : t('k2.openOrder')} <Kbd dark>F2</Kbd>
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" disabled={!canPay} onClick={() => onPayMode(true)} icon={<CreditCard className="w-4 h-4" />}>
            {t('k2.pay')} <Kbd>F4</Kbd>
          </Button>
          <Button variant="outline" size="lg" onClick={onOpenOld} icon={<ExternalLink className="w-4 h-4" />}>
            {t('k2.openBill')}
          </Button>
        </div>
        {pending.length > 0 && order && <div className="text-[12px] font-semibold text-muted text-center">{t('k2.payAfterSend')}</div>}
      </div>
    </aside>
  );
};
