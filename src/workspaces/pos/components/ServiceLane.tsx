import React from 'react';
import { Bike, ShoppingBag, Utensils } from 'lucide-react';
import { Button, Elapsed, Money, StatusBadge } from '../../../design-system';
import type { Order } from '../../../features/orders/services/ordersApi';
import { getQueueActions, itemName, orderNo } from '../../../features/orders/components/queue/actions';
import type { ActionContext, QueueAction } from '../../../features/orders/components/queue/actions';
import { minutesSince } from '../../../core/lib/format';
import { t } from '../../../core/i18n';

const RANK: Record<string, number> = { PENDING: 0, SEARCHING_COURIER: 0, READY_FOR_PICKUP: 1, ACCEPTED: 2, PREPARING: 2 };

/**
 * Olib ketish va yetkazish tasmasi (zal ostida). Har kartada bitta asosiy amal — navbatdagi bilan
 * bir xil mantiq (getQueueActions / useOrderActions): ikki xil qoida yo'q.
 */
export const ServiceLane: React.FC<{
  orders: Order[];
  now: number;
  ctx: ActionContext;
  busyUuid: string | null;
  onAction: (o: Order, a: QueueAction) => void;
  onOpen: (uuid: string) => void;
}> = ({ orders, now, ctx, busyUuid, onAction, onOpen }) => {
  const list = [...orders].sort((a, b) => (RANK[a.status] ?? 3) - (RANK[b.status] ?? 3) || a.created_at.localeCompare(b.created_at));
  return (
    <section className="flex flex-col gap-2 min-h-0">
      <div className="flex items-center gap-2.5">
        <h3 className="text-[15px] font-black text-ink">{t('k2.lane')}</h3>
        <span className="text-[12px] font-bold text-muted">{t('k2.laneCount', { n: list.length })}</span>
      </div>
      {list.length === 0 ? (
        <div className="text-[13px] font-semibold text-muted py-3">{t('k2.laneEmpty')}</div>
      ) : (
        <div className="grid grid-cols-4 gap-2.5">
          {list.slice(0, 8).map((o) => {
            const pending = o.status === 'PENDING' || o.status === 'SEARCHING_COURIER';
            const ready = o.status === 'READY_FOR_PICKUP';
            const { primary } = getQueueActions(o, ctx);
            const Icon = o.delivery_type === 'DELIVERY' ? Bike : o.delivery_type === 'PICKUP' ? ShoppingBag : Utensils;
            return (
              <div
                key={o.uuid}
                role="button"
                tabIndex={0}
                onClick={() => onOpen(o.uuid)}
                onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onOpen(o.uuid)}
                className={`bg-surface border rounded-2xl p-3 flex flex-col gap-1.5 cursor-pointer hover:border-edge-strong transition ${
                  pending ? 'border-brand-dark shadow-[0_0_0_2px_rgb(var(--color-brand-soft))]' : 'border-edge'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <b className="text-[14px] text-ink">{orderNo(o)}</b>
                  <StatusBadge status={o.status} className="ml-auto" />
                </div>
                <div className="text-[12.5px] text-ink/80 truncate flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 text-muted shrink-0" />
                  <span className="text-muted">{o.contact_name || (o.hall_name ?? '')}</span>
                  <span className="truncate">{(o.items || []).map((i) => `${itemName(i)} ×${i.quantity}`).join(', ')}</span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <div className="flex flex-col">
                    <Money value={o.total_price} className="text-[15px] font-extrabold text-ink" />
                    {(pending || ready) && (
                      <Elapsed minutes={minutesSince(pending ? o.created_at : o.updated_at || o.created_at, now)} kind={pending ? 'pending' : 'ready'} className="text-[12px]" />
                    )}
                  </div>
                  {primary && (
                    <Button
                      size="sm"
                      variant={primary.tone === 'primary' ? 'primary' : 'outline'}
                      loading={busyUuid === o.uuid}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAction(o, primary);
                      }}
                    >
                      {primary.label}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
