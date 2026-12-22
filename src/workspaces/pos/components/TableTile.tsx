import React from 'react';
import { Check, QrCode } from 'lucide-react';
import { Elapsed, Money, TONE_CLASS, elapsedTone } from '../../../design-system';
import { isAwaitingQrConfirm } from '../../../features/orders/services/ordersApi';
import type { TableModel } from '../../../features/tables/services/tablesApi';
import { t } from '../../../core/i18n';

/**
 * Stol plitkasi: chap chiziq — o'tgan vaqt (yashil/sariq/qizil), belgi — kerakli harakat,
 * sariq ramka — tanlangan. Bo'sh stol — uzuq chiziqli, ko'zga tashlanmaydi.
 */
export const TableTile: React.FC<{
  table: TableModel;
  minutes: number;
  selected: boolean;
  onClick: () => void;
  onOpen: () => void;
}> = ({ table, minutes, selected, onClick, onOpen }) => {
  const order = table.current_order;
  const ring = selected ? 'outline outline-[3px] outline-brand -outline-offset-1 shadow-[0_6px_18px_rgba(242,178,0,.25)]' : '';
  if (!order) {
    return (
      <button
        type="button"
        onClick={onClick}
        onDoubleClick={onOpen}
        aria-pressed={selected}
        className={`h-[132px] rounded-2xl border-[1.5px] border-dashed border-edge-strong text-left px-4 py-3 flex flex-col cursor-pointer hover:bg-surface transition ${ring}`}
      >
        <span className="text-[26px] font-black text-subtle leading-none">{table.table_number}</span>
        <span className="mt-1.5 text-[13px] font-bold text-muted">
          {table.status === 'RESERVED' ? t('k2.reserved') : t('k2.free')}
        </span>
      </button>
    );
  }
  const tone = elapsedTone(minutes, 'table');
  const qr = isAwaitingQrConfirm(order);
  const ready = order.status === 'READY_FOR_PICKUP';
  return (
    <button
      type="button"
      onClick={onClick}
      onDoubleClick={onOpen}
      aria-pressed={selected}
      className={`relative h-[132px] rounded-2xl bg-surface border border-edge text-left pl-5 pr-3 py-3 flex flex-col overflow-hidden cursor-pointer hover:border-edge-strong transition ${ring}`}
    >
      <span className={`absolute left-0 top-0 bottom-0 w-1.5 ${TONE_CLASS[tone].bar}`} />
      {(qr || ready) && (
        <span
          className={`absolute right-2.5 top-2.5 inline-flex items-center gap-1 h-6 px-2 rounded-lg text-[11.5px] font-extrabold ${
            qr ? 'bg-brand-soft text-brand' : 'bg-success-soft text-success-ink'
          }`}
        >
          {qr ? <QrCode className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
          {qr ? t('k2.qrConfirm') : t('k2.foodReady')}
        </span>
      )}
      <span className="text-[26px] font-black text-ink leading-none">{table.table_number}</span>
      <Elapsed minutes={minutes} kind="table" className="mt-1.5 text-[14px]" />
      <span className="mt-auto flex items-baseline gap-1.5 min-w-0">
        <Money value={order.total_price} className="text-[16px] font-extrabold text-ink" />
        {order.waiter_name && <span className="text-[12px] font-semibold text-muted truncate">{order.waiter_name}</span>}
      </span>
    </button>
  );
};
