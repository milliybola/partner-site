import { useEffect, useMemo, useState } from 'react';
import type { Order } from '../../features/orders/services/ordersApi';
import { shiftApi } from '../../features/shifts/services/shiftApi';
import type { Shift } from '../../features/shifts/services/shiftApi';
import { STALE_MINUTES } from '../../features/orders/components/queue/OrderCard';
import { minutesSince, parseDate } from '../../core/lib/format';
import type { AttentionItem } from './HomeParts';

const STALE_SHIFT_HOURS = 18;
const NEW_WAIT_MIN = 5; // shuncha daqiqadan beri qabul qilinmagan yangi buyurtma

/** Bosh sahifa «Diqqat talab qiladi» ro'yxati: smena + jonli buyurtmalardan */
export function useAttention(orders: Order[], withShift: boolean): AttentionItem[] {
  const [shift, setShift] = useState<Shift | null | undefined>(undefined);
  useEffect(() => {
    if (!withShift) return;
    shiftApi.getCurrentShift(null, { silent: true }).then(setShift).catch(() => setShift(undefined));
  }, [withShift]);
  // Vaqt har daqiqada yangilanadi (render ichida Date.now chaqirilmaydi)
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  return useMemo(() => {
    const out: AttentionItem[] = [];
    const opened = shift ? parseDate(shift.opened_at) : null;
    if (opened && now - opened.getTime() > STALE_SHIFT_HOURS * 3_600_000) {
      const h = Math.floor((now - opened.getTime()) / 3_600_000);
      out.push({ id: 'shift', tone: 'bad', to: '/shift', text: h >= 48 ? `Smena ${Math.floor(h / 24)} kundan beri yopilmagan` : `Smena ${h} soatdan beri ochiq`, hint: 'Kecha yopilmagan — hisobotlar noto‘g‘ri chiqadi. Yoping.' });
    }
    const live = orders.filter((o) => !['DELIVERED', 'COMPLETED', 'CANCELLED', 'REJECTED'].includes(o.status));
    const stale = live.filter((o) => minutesSince(o.created_at, now) >= STALE_MINUTES);
    if (stale.length) out.push({ id: 'stale', tone: 'bad', to: '/orders', text: `${stale.length} ta eskirgan buyurtma`, hint: '3 soatdan oshgan, yopilmagan — ochib yakunlang yoki bekor qiling' });
    const waiting = live.filter((o) => o.status === 'PENDING' && minutesSince(o.created_at, now) >= NEW_WAIT_MIN && minutesSince(o.created_at, now) < STALE_MINUTES);
    if (waiting.length) out.push({ id: 'new', tone: 'warn', to: '/orders', text: `${waiting.length} ta buyurtma qabul qilinmagan`, hint: `${NEW_WAIT_MIN} daqiqadan ko‘p kutmoqda — mijoz kutyapti` });
    return out;
  }, [orders, shift, now]);
}
