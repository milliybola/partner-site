import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('../api/client', () => ({ default: { post: (...args: unknown[]) => post(...args) } }));

import { STORAGE_KEYS } from '../config/constants';
import { appendQueuedOrderItems, enqueueOrder, enqueueTablePayment, flushQueue, getQueue } from './offline';

const login = () =>
  localStorage.setItem(
    STORAGE_KEYS.PARTNER_DATA,
    JSON.stringify({ uuid: 'p-1', staff_uuid: 's-1', role: 'cashier', user_type: 'staff', current_filial: { uuid: 'f-1' } }),
  );

const dineIn = (id: string) =>
  enqueueOrder({ id, kind: 'DINE_IN', payload: { table: 't-1', items: [{ product_uuid: 'a', quantity: 1 }] }, label: '5-stol +', total: 10_000 });

beforeEach(() => {
  localStorage.clear();
  post.mockReset();
  login();
});

describe('oflayn: band stolga taom qo\'shish bitta yozuvga yig\'iladi', () => {
  it('qatorlar va summa qo\'shiladi, bitta buyurtma bo\'lib yuboriladi', async () => {
    dineIn('c-1');
    expect(appendQueuedOrderItems('c-1', [{ product_uuid: 'b', quantity: 2 }], 16_000)).toBe(true);
    const [q] = getQueue();
    expect(q.payload.items).toEqual([{ product_uuid: 'a', quantity: 1 }, { product_uuid: 'b', quantity: 2 }]);
    expect(q.total).toBe(26_000);

    post.mockResolvedValue({ data: { data: { uuid: 'srv-1' } } });
    await flushQueue();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][1]).toMatchObject({ table: 't-1', client_uuid: 'c-1', items: [{ product_uuid: 'a' }, { product_uuid: 'b' }] });
  });

  it('yozuv yo\'q yoki rad etilgan bo\'lsa — false (yangi yozuv ochiladi)', () => {
    expect(appendQueuedOrderItems('yoq', [{}], 1)).toBe(false);
    dineIn('c-2');
    localStorage.setItem(
      Object.keys(localStorage).find((k) => k.startsWith('milliygo_offline_orders:'))!,
      JSON.stringify(getQueue().map((o) => ({ ...o, error: 'rad' }))),
    );
    expect(appendQueuedOrderItems('c-2', [{}], 1)).toBe(false);
  });

  it('to\'lovi navbatga yozilgan buyurtmaga taom qo\'shilmaydi (to\'lanmagan taom to\'langanga aralashmasin)', () => {
    dineIn('c-3');
    expect(enqueueTablePayment({ table_uuid: 't-1', order_uuids: [], client_uuids: ['c-3'], method: 'CASH', label: '5-stol', total: 10_000 })).toBe(true);
    expect(appendQueuedOrderItems('c-3', [{ product_uuid: 'b', quantity: 1 }], 8_000)).toBe(false);
  });
});

describe('oflayn: band stolga taom serverdagi buyurtmaga qo\'shiladi (add_to)', () => {
  it('add-items ga client_uuid bilan ketadi, yangi buyurtma ochilmaydi va stol hisobiga «yaratilmagan» deb kirmaydi', async () => {
    enqueueOrder({ id: 'a-1', kind: 'DINE_IN', add_to: 'srv-9', payload: { table: 't-1', items: [{ product_uuid: 'n', quantity: 1 }] }, label: '5-stol +', total: 4_000 });
    expect(appendQueuedOrderItems('a-1', [{ product_uuid: 'n', quantity: 1 }], 4_000)).toBe(true);
    const { queuedTableOrders } = await import('./offline');
    expect(queuedTableOrders('t-1')).toEqual([]);
    post.mockResolvedValue({ data: { data: { uuid: 'srv-9' } } });
    await flushQueue();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe('orders/partner-pos/srv-9/add-items/');
    expect(post.mock.calls[0][1]).toEqual({ items: [{ product_uuid: 'n', quantity: 1 }, { product_uuid: 'n', quantity: 1 }], client_uuid: 'a-1' });
    expect(getQueue()).toEqual([]);
  });
});
