import { useCallback, useEffect, useState } from 'react';
import { tablesApi } from '../services/tablesApi';
import { billChangedSince, seenTotal, unseenBillable } from './billCheck';
import type { SeenBill } from './billCheck';
import type { TableBill, TableModel } from '../services/tablesApi';
import { useToast } from '../../../core/components/ToastProvider';
import { useShiftNotOpenPrompt } from '../../../core/components/useShiftNotOpenPrompt';
import { formatMoney } from '../../../core/lib/format';
import { getErrorMessage } from '../../../core/lib/errors';
import { usePaymentMethods } from '../../../core/lib/payments';
import type { PayMethod } from '../../../core/lib/payments';
import { cacheGet, enqueueTablePayment, isNetworkError, isPaymentQueued, queuedTableOrders, useOfflineQueue, withCache } from '../../../core/lib/offline';
import { t } from '../../../core/i18n';

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const billCacheKey = (tableUuid: string) => `table-bill:${tableUuid}`;

/** `done` — to'landi yoki navbatga yozildi; `paid` — serverda to'langan buyurtmalar; `closed` — stol seansi yopildi */
export interface PayResult {
  done: boolean;
  paid: string[];
  closed?: boolean;
}

/**
 * Stol hisobi va uni to'lash — bitta joyda (eski «Hisob» oynasi ham, Hamkor 2.0 kassasining o'ng paneli ham):
 * D14 tekshiruvi (kassir ko'rgan hisob o'zgargan bo'lsa to'lanmaydi), faqat ko'rilgan buyurtmalar to'lanadi,
 * internet yo'q bo'lsa — oflayn navbat. Mantiq TableBillSheet'dan o'zgarishsiz ko'chirilgan.
 */
export function useTableBill(table: TableModel | null, { onChanged, onClose }: { onChanged: () => void; onClose: () => void }) {
  const toast = useToast();
  const promptShift = useShiftNotOpenPrompt();
  const { methods: payMethods } = usePaymentMethods();
  const queue = useOfflineQueue();
  const [bill, setBill] = useState<TableBill | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Internet yo'q: null — hisob serverdan; raqam — keshdagi nusxa vaqti; 0 — keshda yo'q */
  const [cachedAt, setCachedAt] = useState<number | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [method, setMethod] = useState<PayMethod>('CASH');
  /** D14: hisob kassir ko'rganidan o'zgargani haqida ogohlantirish (yangi buyurtma, summa farqi) */
  const [notice, setNotice] = useState<string | null>(null);
  const offline = cachedAt !== null;

  const apply = useCallback(
    (b: TableBill) => {
      setBill(b);
      // Odatada butun stol to'lanadi: tasdiqlangan, to'lanmagan (va to'lovi navbatda bo'lmagan) buyurtmalar oldindan tanlangan
      const server = b.orders.filter((o) => o.billable && !isPaymentQueued(o.uuid)).map((o) => o.uuid);
      const unsent = table ? queuedTableOrders(table.uuid).filter((o) => !isPaymentQueued(o.id)).map((o) => o.id) : [];
      setPicked(new Set([...server, ...unsent]));
    },
    [table],
  );

  const load = useCallback(async () => {
    if (!table) return;
    setLoading(true);
    setError(null);
    try {
      const key = billCacheKey(table.uuid);
      const { data, fromCache } = await withCache(key, () => tablesApi.getTableBill(table.uuid));
      setCachedAt(fromCache ? (cacheGet(key)?.at ?? 0) : null);
      apply(data);
    } catch (e) {
      if (isNetworkError(e)) {
        // Keshda yo'q: faqat stolga internetsiz ochilgan buyurtmalar (bo'lsa) to'lanadi
        setCachedAt(0);
        apply({
          table_uuid: table.uuid,
          table_number: table.table_number,
          session: null,
          orders: [],
          bill: { subtotal: 0, service_charge_amount: 0, total: 0, orders_count: 0 },
        });
      } else {
        setError(getErrorMessage(e, t('bill.loadFail')));
      }
    } finally {
      setLoading(false);
    }
  }, [table, apply]);

  useEffect(() => {
    setBill(null);
    setCachedAt(null);
    setNotice(null);
    if (table) void load();
  }, [table, load]);

  useEffect(() => {
    if (payMethods.length && !payMethods.some((m) => m.value === method)) setMethod(payMethods[0].value);
  }, [payMethods, method]);

  // Har renderda navbatdan o'qiladi (useOfflineQueue navbat o'zgarganda qayta chizadi): to'lovi navbatdagi
  // buyurtma qayta tanlanmaydi — pul ikki marta olinmasin
  const queuedSet = new Set((bill?.orders ?? []).filter((o) => isPaymentQueued(o.uuid)).map((o) => o.uuid));
  const billable = (bill?.orders ?? []).filter((o) => o.billable && !queuedSet.has(o.uuid));
  /** Stolga internetsiz ochilgan, hali serverga yetmagan buyurtmalar (shu xodim navbatidan) */
  const unsent = queue.length && table ? queuedTableOrders(table.uuid) : [];
  const unsentPayable = unsent.filter((o) => !isPaymentQueued(o.id));

  const selectedTotal =
    billable.filter((o) => picked.has(o.uuid)).reduce((s, o) => s + num(o.total_price), 0) +
    unsentPayable.filter((o) => picked.has(o.id)).reduce((s, o) => s + num(o.total), 0);
  const dueTotal = billable.reduce((s, o) => s + num(o.total_price), 0) + unsentPayable.reduce((s, o) => s + num(o.total), 0);
  const dueCount = billable.length + unsentPayable.length;
  const allPicked = billable.length > 0 && billable.every((o) => picked.has(o.uuid));
  const pickedCount = billable.filter((o) => picked.has(o.uuid)).length + unsentPayable.filter((o) => picked.has(o.id)).length;

  const toggle = (uuid: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(uuid)) next.delete(uuid);
      else next.add(uuid);
      return next;
    });

  /** To'lovni oflayn navbatga yozish: aynan tanlangan buyurtmalar, bitta usul */
  const queuePayment = (): boolean => {
    if (!table) return false;
    try {
      const added = enqueueTablePayment({
        table_uuid: table.uuid,
        order_uuids: billable.filter((o) => picked.has(o.uuid)).map((o) => o.uuid),
        client_uuids: unsentPayable.filter((o) => picked.has(o.id)).map((o) => o.id),
        method,
        label: `${t('table.n', { n: table.table_number })} · ${t('bill.title')}`,
        total: selectedTotal,
      });
      if (!added) {
        toast.error(t('bill.queuedAlready'));
        return false;
      }
      toast.success(t('bill.queuedSaved', { n: table.table_number }));
      onChanged();
      onClose();
      return true;
    } catch (e) {
      toast.error(getErrorMessage(e, t('msg.paySaveFail')));
      return false;
    }
  };

  const pay = async (): Promise<PayResult> => {
    if (!table || !bill || pickedCount === 0) return { done: false, paid: [] };
    // Internet yo'q yoki serverga hali yetmagan buyurtma tanlangan — to'g'ridan navbatga
    if (offline || unsentPayable.some((o) => picked.has(o.id))) {
      return { done: queuePayment(), paid: [] };
    }
    setSaving(true);
    setNotice(null);
    // D14: doim kassir ko'rgan buyurtmalar ro'yxati yuboriladi (butun stol bo'lsa ham) — kassir hisobni ko'rib
    // turganda ofitsiant qo'shgan buyurtma ko'rilmasdan "to'langan" bo'lib qolmasin
    const seen: SeenBill = {
      billable: billable.map((o) => o.uuid),
      picked: billable.filter((o) => picked.has(o.uuid)).map((o) => ({ uuid: o.uuid, total: o.total_price })),
      wholeTable: allPicked,
    };
    try {
      // To'lovdan oldin serverdagi hisob bilan solishtiriladi: yangi buyurtma yoki taom qo'shilgan bo'lsa — to'lamaymiz
      const fresh = await tablesApi.getTableBill(table.uuid);
      if (billChangedSince(seen, fresh, isPaymentQueued)) {
        apply(fresh);
        setNotice(t('bill.changed'));
        return { done: false, paid: [] };
      }
      const next = await tablesApi.payTableBill(table.uuid, method, seen.picked.map((p) => p.uuid));
      onChanged();
      // Tekshiruv va to'lov orasidagi soniyada taom qo'shilgan bo'lsa — server ko'proq yozadi: kassirga farqni aytamiz
      const paidTotal = next.paid ? Number(next.paid.total) : NaN;
      const expected = seenTotal(seen);
      if (Number.isFinite(paidTotal) && paidTotal !== expected) {
        toast.error(t('bill.paidDiff', { paid: formatMoney(paidTotal), seen: formatMoney(expected) }));
        setNotice(t('bill.paidDiff', { paid: formatMoney(paidTotal), seen: formatMoney(expected) }));
      } else {
        toast.success(t('bill.paid'));
      }
      if (next.session) {
        apply(next);
        if (seen.wholeTable && unseenBillable(seen, next, isPaymentQueued) > 0) setNotice((n) => n ?? t('bill.newAfterPay'));
      } else if (!Number.isFinite(paidTotal) || paidTotal === expected) {
        onClose();
      } else {
        apply(next); // stol yopildi, lekin farq ogohlantirishi ko'rinib tursin
      }
      return { done: true, paid: seen.picked.map((p) => p.uuid), closed: !next.session };
    } catch (e) {
      if (isNetworkError(e)) {
        // So'rov yetib borganmi — noma'lum: navbat yuborishdan oldin server holatini tekshiradi (pul ikki marta yozilmaydi)
        return { done: queuePayment(), paid: [] };
      }
      // D36: smena ochilmagan — hech narsa to'lanmadi, hisob o'zgarmadi
      if (promptShift(e)) return { done: false, paid: [] };
      toast.error(getErrorMessage(e, t('bill.payFail')));
      void load(); // boshqa kassir to'lagan bo'lishi mumkin — yangi holatni ko'rsatamiz
      return { done: false, paid: [] };
    } finally {
      setSaving(false);
    }
  };


  return { bill, loading, saving, error, cachedAt, offline, picked, setPicked, method, setMethod, notice, setNotice, payMethods, queue, queuedSet, billable, unsent, unsentPayable, selectedTotal, dueTotal, dueCount, allPicked, pickedCount, toggle, load, pay };
}
