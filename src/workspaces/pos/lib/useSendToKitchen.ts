import { useRef } from 'react';
import { useToast } from '../../../core/components/ToastProvider';
import { useShiftNotOpenPrompt } from '../../../core/components/useShiftNotOpenPrompt';
import { getErrorMessage } from '../../../core/lib/errors';
import { appendQueuedOrderItems, enqueueOrder, isNetworkError, isPaymentQueued, newClientUuid, queuedTableOrders } from '../../../core/lib/offline';
import { ordersApi } from '../../../features/orders/services/ordersApi';
import { printKitchenTicket } from '../../../features/orders/utils/printing';
import { buildPosItems } from '../../../features/orders/utils/posCart';
import type { CatalogProduct } from '../../../features/orders/utils/posCart';
import type { TableModel } from '../../../features/tables/services/tablesApi';
import { t } from '../../../core/i18n';

export interface PendingLine {
  product: CatalogProduct;
  qty: number;
}

/**
 * «Oshxonaga yuborish» — stol oynasi (TableOrderModal) bilan bir xil qoidalar:
 *  - band stol: taomlar o'sha buyurtmaga bitta so'rovda qo'shiladi (to'langan bo'lsa server yangi hisob ochadi);
 *  - bo'sh stol: yangi buyurtma, qurilma ID'si bilan (qayta yuborilsa server ikkinchisini yaratmaydi);
 *  - internet yo'q: oflayn navbat + oshxona cheki shu yerda chiqadi;
 *  - smena ochilmagan: smena oynasi taklif qilinadi.
 * `true` — yuborildi yoki navbatga yozildi (ro'yxat tozalanadi).
 */
export function useSendToKitchen() {
  const toast = useToast();
  const promptShift = useShiftNotOpenPrompt();
  const createAttempt = useRef<{ key: string; uuid: string } | null>(null);

  return async (table: TableModel, lines: PendingLine[]): Promise<boolean> => {
    if (!lines.length) return false;
    const label = t('table.n', { n: table.table_number });
    const order = table.current_order;
    const count = lines.reduce((s, l) => s + l.qty, 0);
    const total = lines.reduce((s, l) => s + (l.product.price || 0) * l.qty, 0);
    const items = buildPosItems(lines.map((l) => ({ product: l.product, quantity: l.qty })));
    const ticket = () =>
      printKitchenTicket({
        table_number: label,
        delivery_type: 'DINE_IN',
        items: lines.map((l) => ({ name: l.product.name, quantity: l.qty, options: '' })),
      }).catch(() => undefined);

    try {
      if (order) {
        const res = await ordersApi.addOrderItems(order.uuid, { items });
        if (res?.new_bill) toast.info(t('bill.newBill', { n: `#${order.order_number || ''}`, m: res.data?.order_number || '' }));
        else toast.success(t('tom.sentToKitchen', { n: count }));
      } else {
        const payload = { table: table.uuid, payment_method: 'CASH', items };
        const key = JSON.stringify(payload);
        const clientUuid = createAttempt.current?.key === key ? createAttempt.current.uuid : newClientUuid();
        createAttempt.current = { key, uuid: clientUuid };
        await ordersApi.createDineInOrder({ ...payload, client_uuid: clientUuid });
        createAttempt.current = null;
        toast.success(t('tom.created', { n: label }));
      }
      return true;
    } catch (err) {
      if (isNetworkError(err)) {
        try {
          if (order) {
            enqueueOrder({ id: newClientUuid(), kind: 'DINE_IN', add_to: order.uuid, payload: { table: table.uuid, items }, label: `${label} +`, total });
            toast.info(t('offline.tableAddQueued', { n: label, p: lines.map((l) => `${l.product.name} × ${l.qty}`).join(', ') }));
          } else {
            const clientUuid = createAttempt.current?.uuid ?? newClientUuid();
            const payload = { table: table.uuid, payment_method: 'CASH', items, client_uuid: clientUuid };
            // Shu stolga internetsiz ochilgan buyurtma bo'lsa — taomlar o'shanga (stolda bitta hisob)
            const queued = queuedTableOrders(table.uuid).find((o) => !isPaymentQueued(o.id));
            if (!queued || !appendQueuedOrderItems(queued.id, items, total)) {
              enqueueOrder({ id: clientUuid, kind: 'DINE_IN', payload, label, total });
            }
            createAttempt.current = null;
            toast.info(t('offline.tableQueued', { n: label }));
          }
        } catch (qErr) {
          toast.error(getErrorMessage(qErr, t('tom.addFail')));
          return false;
        }
        void ticket();
        return true;
      }
      if (!promptShift(err)) toast.error(getErrorMessage(err, order ? t('tom.addFail') : t('tom.createFail')));
      return false;
    }
  };
}
