/**
 * «Keyingi ish» — kassa o'zi tanlaydigan eng muhim ish (Enter bilan bajariladi).
 * Tartib (yuqorisi ustun):
 *  1. Qabul qilinmagan yangi buyurtma (ilova, QR, telefon) — eng uzoq kutayotgani
 *  2. Stolga taom tayyor — olib borish kerak
 *  3. Olib ketish / yetkazish tayyor — mijozga yoki kuryerga berish
 *  4. Stol 40 daqiqadan ko'p ochiq — hisobni tekshirish
 */
import { ELAPSED } from '../../../design-system/tokens';

export interface JobTable {
  uuid: string;
  table_number: string;
  current_order?: { uuid: string; status: string; created_at: string; order_source?: string } | null;
}
export interface JobOrder {
  uuid: string;
  status: string;
  created_at: string;
  updated_at?: string;
  order_number?: string;
  id?: number;
  delivery_type?: string;
}

export type Job<T extends JobTable = JobTable, O extends JobOrder = JobOrder> =
  | { kind: 'accept'; order: O; minutes: number }
  | { kind: 'acceptTable'; table: T; minutes: number }
  | { kind: 'serveTable'; table: T; minutes: number }
  | { kind: 'handOver'; order: O; minutes: number }
  | { kind: 'longTable'; table: T; minutes: number };

const RANK: Record<Job['kind'], number> = { accept: 0, acceptTable: 0, serveTable: 1, handOver: 2, longTable: 3 };

const isPending = (s: string) => s === 'PENDING' || s === 'SEARCHING_COURIER' || s === 'NEW';

export const computeJobs = <T extends JobTable, O extends JobOrder>(
  tables: T[],
  orders: O[],
  minutesOf: (iso: string) => number,
): Job<T, O>[] => {
  const jobs: Job<T, O>[] = [];
  for (const o of orders) {
    if (isPending(o.status)) jobs.push({ kind: 'accept', order: o, minutes: minutesOf(o.created_at) });
    else if (o.status === 'READY_FOR_PICKUP') jobs.push({ kind: 'handOver', order: o, minutes: minutesOf(o.updated_at || o.created_at) });
  }
  for (const tb of tables) {
    const co = tb.current_order;
    if (!co) continue;
    const m = minutesOf(co.created_at);
    if (isPending(co.status)) jobs.push({ kind: 'acceptTable', table: tb, minutes: m });
    else if (co.status === 'READY_FOR_PICKUP') jobs.push({ kind: 'serveTable', table: tb, minutes: m });
    else if (m >= ELAPSED.table.bad) jobs.push({ kind: 'longTable', table: tb, minutes: m });
  }
  return jobs.sort((a, b) => RANK[a.kind] - RANK[b.kind] || b.minutes - a.minutes);
};
