import { useCallback, useEffect, useState } from 'react';
import apiClient from '../../core/api/client';
import { applyQueuedPayments, currentFilial, withCache } from '../../core/lib/offline';
import { getPartner } from '../../core/lib/session';
import { tablesApi } from '../../features/tables/services/tablesApi';
import type { Hall, TableModel } from '../../features/tables/services/tablesApi';
import { ordersApi } from '../../features/orders/services/ordersApi';
import type { Order } from '../../features/orders/services/ordersApi';
import { statusGroup } from '../../features/orders/utils/status';
import { mapCategories, mapPosProduct } from '../../features/orders/utils/posCart';
import type { CatalogProduct } from '../../features/orders/utils/posCart';

const POLL_MS = 15_000;

const num = (s: string) => {
  const n = parseInt(s, 10);
  return Number.isNaN(n) ? Number.MAX_SAFE_INTEGER : n;
};
const sortTables = (list: TableModel[]) =>
  [...list].sort(
    (a, b) =>
      (a.display_order ?? 0) - (b.display_order ?? 0) ||
      num(a.table_number) - num(b.table_number) ||
      a.table_number.localeCompare(b.table_number),
  );

/** Olib ketish, yetkazish va o'z-o'ziga xizmat zali — faol buyurtmalar (Sotuv sahifasi bilan bir xil filtr) */
const isServiceOrder = (o: Order) =>
  (o.delivery_type === 'PICKUP' || o.delivery_type === 'DELIVERY' || (o.delivery_type === 'DINE_IN' && !!o.hall_uuid)) &&
  statusGroup(o.status) !== 'DONE';

export type LoadState = 'loading' | 'ready' | 'error';

/**
 * Kassa ma'lumotlari: stollar, zallar, olib ketish/yetkazish navbati. Eski kassa bilan bir xil kesh kalitlari —
 * internet uzilsa oxirgi holat ochiladi (`stale`). Har 15 soniyada va oynaga qaytilganda jim yangilanadi.
 */
export function useKassaData() {
  const [tables, setTables] = useState<TableModel[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [state, setState] = useState<LoadState>('loading');
  const [error, setError] = useState<unknown>(null);
  const [stale, setStale] = useState(false);
  const scope = currentFilial() || getPartner()?.uuid || '-';

  const loadTables = useCallback(async () => {
    try {
      const { data, fromCache } = await withCache(`tables:${scope}`, () => tablesApi.getTables());
      setTables(sortTables(Array.isArray(data) ? data : []));
      setStale(fromCache);
      setState('ready');
    } catch (err) {
      setError(err);
      setState((s) => (s === 'ready' ? s : 'error'));
    }
  }, [scope]);

  const loadHalls = useCallback(async () => {
    try {
      const { data } = await withCache(`halls:${scope}`, () => tablesApi.getHalls());
      setHalls(Array.isArray(data) ? data : []);
    } catch {
      /* zalsiz ham ishlaydi */
    }
  }, [scope]);

  const loadOrders = useCallback(async () => {
    try {
      const all = await ordersApi.getOrders();
      setOrders(applyQueuedPayments(all).filter(isServiceOrder));
    } catch {
      /* keyingi urinishda */
    }
  }, []);

  const refresh = useCallback(() => {
    void loadTables();
    void loadOrders();
  }, [loadTables, loadOrders]);

  useEffect(() => {
    const first = setTimeout(() => {
      void loadHalls();
      refresh();
    }, 0);
    const id = setInterval(refresh, POLL_MS);
    window.addEventListener('focus', refresh);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      window.removeEventListener('focus', refresh);
    };
  }, [loadHalls, refresh]);

  return { tables, halls, orders, setOrders, state, error, stale, refresh };
}

/** F2 uchun menyu: eski kassa bilan bir xil kesh (internetsiz ham ishlaydi), faqat sotuvdagilar */
export function useCatalogProducts() {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  useEffect(() => {
    const partnerUuid = getPartner()?.uuid;
    if (!partnerUuid) return;
    let alive = true;
    withCache(`catalog:${partnerUuid}`, async () => {
      const r = await apiClient.get(`partner/category/?partner=${partnerUuid}`);
      return r.data?.data?.categories || r.data?.categories || r.data?.data || r.data || [];
    })
      .then(({ data }) => {
        if (!alive) return;
        const cats = mapCategories(data, mapPosProduct).filter((c) => c.is_active);
        setProducts(cats.flatMap((c) => c.products).filter((p) => p.is_available));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return products;
}
