import { parseDate } from '../../core/lib/format';
import type { ReportPeriod } from './pages/ReportsPage';

/* Statistika va Moliya grafigi tanlangan davrga bo'ysunadi (audit 9): server 30 kun beradi, biz davrni kesamiz. */
export type ChartDay = { date: string; orders: number; revenue: number };
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Tanlangan davr kunlari (bo'sh kunlar 0 bilan): Hafta — dushanbadan, Oy — 1-sanadan, Umumiy — oxirgi 30 kun
 * (server grafikni 30 kun beradi). Bugun uchun grafik yo'q — bitta ustun ma'no bermaydi.
 */
export const periodDays = (period: ReportPeriod, raw: ChartDay[], now = new Date()): ChartDay[] => {
  if (period === 'today') return [];
  const byDay = new Map<string, ChartDay>();
  raw.forEach((r) => {
    const d = parseDate(r.date);
    if (d) byDay.set(dayKey(d), r);
  });
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === 'this_week') start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  else if (period === 'this_month') start.setDate(1);
  else start.setDate(start.getDate() - 29);
  const out: ChartDay[] = [];
  for (const d = new Date(start); d <= now; d.setDate(d.getDate() + 1)) {
    const k = dayKey(d);
    const r = byDay.get(k);
    out.push({ date: k, orders: Number(r?.orders) || 0, revenue: Number(r?.revenue) || 0 });
  }
  return out;
};
