import React, { useEffect, useState } from 'react';
import { CreditCard, ExternalLink, Plus } from 'lucide-react';
import { Button, Elapsed, Kbd, Money, StateView, StatusBadge } from '../../../design-system';
import { tablesApi } from '../../../features/tables/services/tablesApi';
import type { TableBill, TableModel } from '../../../features/tables/services/tablesApi';
import { isNetworkError } from '../../../core/lib/offline';
import { t } from '../../../core/i18n';

/**
 * O'ng panel: tanlangan stol hisobi. Kassa sahifadan chiqmaydi — hisob shu yerda o'qiladi.
 * Tahrir va to'lov hozircha sinalgan stol oynasida (TableOrderModal); 2-qadamda shu panelga ko'chadi.
 */
export const BillPanel: React.FC<{
  table: TableModel | null;
  minutes: number;
  onAdd: () => void;
  onOpen: () => void;
}> = ({ table, minutes, onAdd, onOpen }) => {
  const order = table?.current_order ?? null;
  /** Oxirgi javob qaysi stol/holat uchunligi bilan: shu tufayli holat effektda tozalanmaydi, hisoblanadi */
  const [res, setRes] = useState<{ sig: string; bill?: TableBill; error?: unknown; offline?: boolean } | null>(null);
  const [reload, setReload] = useState(0);
  // Hisob o'zgarganini stol ro'yxatidagi jami bildiradi — shunda qayta o'qiladi
  const sig = `${table?.uuid}|${order?.uuid}|${order?.total_price}|${order?.status}`;

  useEffect(() => {
    if (!table || !order) return;
    let alive = true;
    tablesApi
      .getTableBill(table.uuid)
      .then((b) => alive && setRes({ sig, bill: b }))
      .catch((err) => alive && setRes({ sig, error: err, offline: isNetworkError(err) }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sig stol/buyurtma o'zgarishini to'liq bildiradi
  }, [sig, reload]);

  // Shu stolning oldingi hisobi yangisi kelguncha ko'rinib turadi (miltillamasin)
  const sameTable = !!res && res.sig.split('|')[0] === table?.uuid && res.sig.split('|')[1] === (order?.uuid ?? '');
  const bill = sameTable ? res?.bill ?? null : null;
  const fresh = res?.sig === sig;
  const state = !order ? 'idle' : fresh ? (res?.bill ? 'ready' : res?.offline ? 'offline' : 'error') : bill ? 'ready' : 'loading';
  const error = fresh ? res?.error : null;

  if (!table) {
    return (
      <aside className="bg-surface border-l border-edge flex items-center justify-center p-6">
        <StateView state="empty" title={t('k2.pickTable')} text={t('k2.pickTableHint')} />
      </aside>
    );
  }

  const lines = (bill?.orders ?? []).filter((o) => !o.is_paid).flatMap((o) => o.items.map((it, i) => ({ key: `${o.uuid}-${i}`, ...it })));

  return (
    <aside className="bg-surface border-l border-edge flex flex-col min-h-0">
      <div className="px-5 pt-4 pb-3 border-b border-edge">
        <div className="flex items-center gap-2.5">
          <h2 className="text-[24px] font-black text-ink tracking-tight">{t('table.n', { n: table.table_number })}</h2>
          {order && <StatusBadge status={order.status} />}
        </div>
        <div className="text-[12.5px] font-semibold text-muted mt-1 flex items-center gap-1.5 flex-wrap">
          {table.hall_name && <span>{table.hall_name}</span>}
          {order?.waiter_name && <span>· {order.waiter_name}</span>}
          {order && (
            <>
              <span>·</span>
              <Elapsed minutes={minutes} kind="table" icon={false} />
            </>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-1">
        {!order ? (
          <StateView state="empty" title={t('k2.freeTable')} text={t('k2.freeTableHint')} />
        ) : state === 'loading' || state === 'idle' ? (
          <StateView state="loading" className="pt-3" />
        ) : state === 'offline' && !bill ? (
          <StateView state="offline" text={t('k2.billOffline')} />
        ) : state === 'error' && !bill ? (
          <StateView state="error" error={error} onRetry={() => setReload((n) => n + 1)} />
        ) : (
          lines.map((l) => (
            <div key={l.key} className="flex items-center gap-3 py-2.5 border-b border-edge text-[14px]">
              <span className="w-9 font-extrabold text-muted tabular-nums">{l.quantity}×</span>
              <span className="flex-1 font-semibold text-ink min-w-0 truncate">
                {l.name}
                {l.free_quantity > 0 && <span className="ml-1.5 text-[11.5px] font-bold text-success-ink">+{l.free_quantity} {t('k2.gift')}</span>}
              </span>
              <Money value={l.line_total} className="font-extrabold text-ink" />
            </div>
          ))
        )}
      </div>

      {order && bill && (
        <div className="px-5 py-3 border-t border-edge">
          <div className="flex justify-between text-[13px] font-semibold text-muted py-0.5">
            <span>{t('k2.items')}</span>
            <Money value={bill.bill.subtotal} />
          </div>
          {Number(bill.bill.service_charge_amount) > 0 && (
            <div className="flex justify-between text-[13px] font-semibold text-muted py-0.5">
              <span>{t('k2.service')}</span>
              <Money value={bill.bill.service_charge_amount} />
            </div>
          )}
          <div className="flex justify-between items-baseline mt-1.5">
            <span className="font-extrabold text-ink">{t('common.total')}</span>
            <Money value={bill.bill.total} className="text-[28px] font-black text-ink tracking-tight" />
          </div>
        </div>
      )}

      <div className="px-5 pb-4 pt-1 grid gap-2">
        <Button size="xl" block onClick={onAdd} icon={<Plus className="w-5 h-5" />}>
          {order ? t('k2.addFood') : t('k2.openOrder')} <Kbd dark>F2</Kbd>
        </Button>
        {order && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="lg" onClick={onOpen} icon={<CreditCard className="w-4 h-4" />}>
              {t('k2.pay')} <Kbd>F4</Kbd>
            </Button>
            <Button variant="outline" size="lg" onClick={onOpen} icon={<ExternalLink className="w-4 h-4" />}>
              {t('k2.openBill')}
            </Button>
          </div>
        )}
      </div>
    </aside>
  );
};
