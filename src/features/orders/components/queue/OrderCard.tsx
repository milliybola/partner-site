import React, { useEffect, useState } from 'react';
import { Bike, Check, ChevronRight, Clock, MapPin, Timer, ShoppingBag, User, Utensils, X } from 'lucide-react';
import type { Order } from '../../services/ordersApi';
import { Badge, Button } from '../../../../core/ui';
import { formatMoney, formatTime, minutesSince, parseDate } from '../../../../core/lib/format';
import { deliveryTypeLabel, statusLabel, statusTone } from '../../utils/status';
import { getQueueActions, isFinal, isHandedToCourier, isPendingLike, itemName, orderNo } from './actions';
import type { ActionContext, QueueAction } from './actions';
import { LocationBadge } from './DeliveryAddressSection';
import { FilialTag } from './FilialTag';
import { t } from '../../../../core/i18n';

const TypeIcon: React.FC<{ type?: string }> = ({ type }) =>
  type === 'DINE_IN' ? <Utensils className="w-3.5 h-3.5" /> : type === 'PICKUP' ? <ShoppingBag className="w-3.5 h-3.5" /> : <Bike className="w-3.5 h-3.5" />;

/** Shundan oshgan faol buyurtma "Eskirgan" deb ko'rsatiladi (daqiqa). */
export const STALE_MINUTES = 180;

/** Waiting time chip — turns amber after 15 min and red after 30 min for active orders. */
export const ElapsedChip: React.FC<{ createdAt: string; now: number; final?: boolean }> = ({ createdAt, now, final }) => {
  const min = minutesSince(createdAt, now);
  if (final) {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-muted tabular-nums">
        <Clock className="w-3.5 h-3.5" /> {formatTime(createdAt)}
      </span>
    );
  }
  // 3 soatdan oshgan faol buyurtma — ehtimol yopilmay qolgan: "293 soat" o'rniga "Eskirgan" va sana
  if (min >= STALE_MINUTES) {
    const d = parseDate(createdAt);
    const day = d ? `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}` : '';
    return (
      <span
        title={`Buyurtma ${formatTime(createdAt)} da kelgan va hali yopilmagan. Yakunlang yoki bekor qiling.`}
        className="inline-flex items-center gap-1 h-6 px-2 rounded-lg text-[12px] font-bold tabular-nums bg-ink text-white whitespace-nowrap"
      >
        <Clock className="w-3.5 h-3.5" />
        {t('card.stale')}{day ? ` · ${day}` : ''}
      </span>
    );
  }
  const tone = min >= 30 ? 'bg-danger-soft text-danger-ink' : min >= 15 ? 'bg-warning-soft text-warning-ink' : 'bg-field text-muted';
  return (
    <span title={`Qabul qilingan vaqt: ${formatTime(createdAt)}`} className={`inline-flex items-center gap-1 h-6 px-2 rounded-lg text-[12px] font-bold tabular-nums whitespace-nowrap ${tone}`}>
      <Clock className="w-3.5 h-3.5" />
      {min < 1 ? t('card.now') : min < 60 ? t('card.min', { n: min }) : t('card.hourMin', { h: Math.floor(min / 60), m: min % 60 })}
    </span>
  );
};

/** Muddatgacha orqaga sanash (mm:ss): 5 daqiqa qolganda sariq, o'tib ketsa qizil «−mm:ss». */
export const DeadlineChip: React.FC<{ deadlineAt: string }> = ({ deadlineAt }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const end = new Date(deadlineAt).getTime();
  if (!Number.isFinite(end)) return null;
  const left = Math.round((end - now) / 1000);
  const abs = Math.abs(left);
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const text = `${left < 0 ? '−' : ''}${h ? `${h}:${pad(m)}` : pad(m)}:${pad(s)}`;
  const tone = left < 0 ? 'bg-danger text-white' : left <= 300 ? 'bg-warning-soft text-warning-ink' : 'bg-brand-soft text-brand';
  return (
    <span
      title={left < 0 ? 'Tayyorlash muddati o‘tib ketdi' : `Tayyorlash muddati: ${formatTime(deadlineAt)} gacha`}
      className={`inline-flex items-center gap-1 h-6 px-2 rounded-lg text-[12px] font-bold tabular-nums ${tone}`}
    >
      <Timer className="w-3.5 h-3.5" />
      {text}
    </span>
  );
};

/** Muddat faqat tayyor bo'lguncha sanaladi (Yangi / Qabul qilingan / Tayyorlanmoqda). */
const COUNTDOWN_STATUSES = new Set(['PENDING', 'NEW', 'SEARCHING_COURIER', 'ACCEPTED', 'PREPARING']);

interface OrderCardProps {
  order: Order;
  now: number;
  ctx: ActionContext;
  highlighted?: boolean;
  busy?: boolean;
  dense?: boolean;
  showStatus?: boolean;
  onOpen: () => void;
  onAction: (a: QueueAction) => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order, now, ctx, highlighted, busy, dense, showStatus, onOpen, onAction }) => {
  const { primary, danger } = getQueueActions(order, ctx);
  const items = order.items || [];
  const pending = isPendingLike(order.status);
  const final = isFinal(order.status);
  const preview = items.slice(0, dense ? 2 : 3);
  const more = items.length - preview.length;

  return (
    <article
      className={`bg-surface rounded-2xl border transition-shadow ${
        pending ? 'border-gold/60' : 'border-edge'
      } ${highlighted ? 'animate-new-order border-brand-bright' : ''} hover:shadow-card`}
    >
      <button type="button" onClick={onOpen} className="w-full text-left p-3.5 pb-3 cursor-pointer" aria-label={`Buyurtma ${orderNo(order)} tafsilotlari`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {order.call_number ? (
              <span className="shrink-0 h-7 px-2 rounded-lg bg-ink text-white text-[16px] font-black tabular-nums flex items-center" title={t('card.callNumber')}>
                № {order.call_number}
              </span>
            ) : null}
            <span className="text-[15px] font-black text-ink tracking-tightest truncate">{orderNo(order)}</span>
            {highlighted && <Badge tone="brand">{t('status.new')}</Badge>}
            {order.delivery_type === 'DELIVERY' && !final && !(order.courier || order.courier_phone) && <Badge tone="danger">{t('card.noCourier')}</Badge>}
          </div>
          {order.deadline_at && COUNTDOWN_STATUSES.has(order.status) ? (
            <DeadlineChip deadlineAt={order.deadline_at} />
          ) : (
            <ElapsedChip createdAt={order.created_at} now={now} final={final} />
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge tone={order.delivery_type === 'DELIVERY' ? 'info' : order.delivery_type === 'DINE_IN' ? 'success' : 'gold'}>
            <TypeIcon type={order.delivery_type} />
            {order.delivery_type === 'DINE_IN' && order.table_number ? t('table.n', { n: order.table_number }) : deliveryTypeLabel(order.delivery_type)}
          </Badge>
          {order.order_source === 'QR' && <Badge tone="gold">{t('table.qr')}</Badge>}
          {showStatus && <Badge tone={statusTone(order.status)}>{statusLabel(order.status)}</Badge>}
          {order.is_paid && <Badge tone="success">{t('card.paid')}</Badge>}
          <FilialTag order={order} />
        </div>

        {preview.length > 0 && (
          <ul className="mt-2.5 space-y-0.5 text-[13px] text-ink">
            {preview.map((it, i) => (
              <li key={it.uuid || i} className="flex gap-1.5 min-w-0">
                <span className="font-bold tabular-nums shrink-0">{it.quantity}×</span>
                <span className="truncate">{itemName(it)}</span>
              </li>
            ))}
            {more > 0 && <li className="text-muted text-[12px]">{t('card.more', { n: more })}</li>}
          </ul>
        )}

        {!dense && order.delivery_type === 'DELIVERY' && <div className="mt-2"><LocationBadge order={order} /></div>}

        {!dense && (order.contact_name || (order.delivery_type === 'DELIVERY' && order.address)) && (
          <div className="mt-2 space-y-0.5 text-[12px] text-muted">
            {order.contact_name && (
              <p className="flex items-center gap-1 truncate">
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{order.contact_name}</span>
              </p>
            )}
            {order.delivery_type === 'DELIVERY' && order.address && (
              <p className="flex items-center gap-1 min-w-0">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{order.address}</span>
              </p>
            )}
          </div>
        )}

        {order.reject_reason && (order.status === 'REJECTED' || order.status === 'CANCELLED') && (
          <p className="mt-2 text-[12px] font-semibold text-danger-ink bg-danger-soft rounded-lg px-2 py-1 line-clamp-2">
            {t('card.reason', { n: order.reject_reason })}
          </p>
        )}

        <div className="mt-2.5 flex items-center justify-between">
          <span className="text-[17px] font-black text-ink tracking-tightest tabular-nums">{formatMoney(order.total_price)}</span>
          <ChevronRight className="w-4 h-4 text-subtle" />
        </div>
      </button>

      {!primary && !danger && isHandedToCourier(order) && (
        <p className="px-3.5 pb-3.5 text-[12px] font-semibold text-muted">{t('card.atCourier')}</p>
      )}

      {(primary || danger) && (
        <div className="px-3.5 pb-3.5">
          {pending ? (
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
              {danger && (
                <Button
                  variant="danger-soft"
                  size="lg"
                  disabled={busy}
                  onClick={() => onAction(danger)}
                  icon={<X className="w-5 h-5" />}
                  aria-label={t('act.reject')}
                  className="px-4"
                >
                  <span className={dense ? 'sr-only' : ''}>{t('act.reject')}</span>
                </Button>
              )}
              {primary && (
                <Button variant="success" size="lg" block className="min-w-0 px-3" loading={busy} onClick={() => onAction(primary)} icon={dense ? undefined : <Check className="w-5 h-5 shrink-0" />}>
                  <span className="truncate">{primary.label}</span>
                </Button>
              )}
            </div>
          ) : (
            primary && (
              <Button variant="primary" size="lg" block className="min-w-0 px-3" loading={busy} onClick={() => onAction(primary)}>
                <span className="truncate">{primary.label}</span>
              </Button>
            )
          )}
        </div>
      )}
    </article>
  );
};
