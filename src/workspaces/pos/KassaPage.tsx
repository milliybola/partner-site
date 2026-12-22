import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Search, ShoppingBag, Undo2 } from 'lucide-react';
import { Button, Kbd, StateView } from '../../design-system';
import { useKassaData, useCatalogProducts } from './useKassaData';
import { TableTile } from './components/TableTile';
import { BillPanel } from './components/BillPanel';
import { ServiceLane } from './components/ServiceLane';
import { CommandPalette } from './components/CommandPalette';
import { computeJobs } from './lib/nextJob';
import { useSendToKitchen } from './lib/useSendToKitchen';
import type { PendingLine } from './lib/useSendToKitchen';
import type { Job } from './lib/nextJob';
import { TableOrderModal } from '../../features/tables/components/TableOrderModal';
import type { TableModel } from '../../features/tables/services/tablesApi';
import type { Order } from '../../features/orders/services/ordersApi';
import { useOrderActions } from '../../features/orders/components/queue/useOrderActions';
import { getQueueActions, orderNo } from '../../features/orders/components/queue/actions';
import { readPrefs } from '../../features/orders/components/queue/prefs';
import { useWorkSettings } from '../../core/lib/workSettings';
import { usePosStatus } from '../../core/lib/usePosStatus';
import { getDisplayName, getPartner } from '../../core/lib/session';
import { minutesSince } from '../../core/lib/format';
import { setUiV2 } from '../../core/lib/uiV2';
import { t } from '../../core/i18n';

type KassaJob = Job<TableModel, Order>;

const TONE_TEXT = { ok: 'text-success-ink', idle: 'text-muted', warn: 'text-warning-ink', bad: 'text-danger-ink' } as const;

/** Klaviatura: input ichida yoki oyna ochiq bo'lsa — kassa tugmalari ishlamaydi */
const typingInField = (e: KeyboardEvent) => {
  const el = e.target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
};

/**
 * Hamkor 2.0 · Kassa — bitta ekran (maket: docs/hamkor-2-maket.html, 2–5-ekranlar).
 * Chapda zal va olib ketish/yetkazish, o'ngda tanlangan hisob, pastda «Keyingi ish» (Enter).
 * Sahifaga o'tish yo'q. Tahrir va to'lov hozircha sinalgan stol oynasida (keyingi qadamda o'ng panelga).
 */
const KassaPage: React.FC = () => {
  const navigate = useNavigate();
  const { tables, halls, orders, setOrders, state, error, stale, refresh } = useKassaData();
  const products = useCatalogProducts();
  const { settings: workSettings } = useWorkSettings();
  const statusItems = usePosStatus(true);
  const partner = getPartner();

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const tableHalls = useMemo(() => halls.filter((h) => !h.self_service).sort((a, b) => a.display_order - b.display_order), [halls]);
  const [hallUuid, setHallUuid] = useState<string | null>(null);
  const activeHall = hallUuid && tableHalls.some((h) => h.uuid === hallUuid) ? hallUuid : tableHalls[0]?.uuid ?? null;
  const visibleTables = useMemo(
    () => (activeHall ? tables.filter((tb) => tb.hall === activeHall || (!tb.hall && activeHall === tableHalls[0]?.uuid)) : tables),
    [tables, activeHall, tableHalls],
  );

  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
  const selected = tables.find((tb) => tb.uuid === selectedUuid) ?? null;
  const minutesOf = useCallback((iso: string) => minutesSince(iso, now), [now]);
  const tableMinutes = (tb: TableModel | null) => (tb?.current_order ? minutesOf(tb.current_order.created_at) : 0);

  const [modal, setModal] = useState<{ table: TableModel; preset?: { product_uuid: string; quantity: number }[] } | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  /** Yuborilmagan taomlar — har stol uchun alohida (stol almashtirilsa yo'qolmaydi) */
  const [pendingMap, setPendingMap] = useState<Record<string, PendingLine[]>>({});
  const pending = (selectedUuid && pendingMap[selectedUuid]) || [];
  const [sending, setSending] = useState(false);
  /** To'lov paneli qaysi stol uchun ochiq */
  const [payFor, setPayFor] = useState<string | null>(null);
  const payMode = !!selectedUuid && payFor === selectedUuid;
  const sendToKitchen = useSendToKitchen();

  const addPending = (tableUuid: string, lines: PendingLine[]) =>
    setPendingMap((m) => {
      const cur = [...(m[tableUuid] ?? [])];
      for (const l of lines) {
        const i = cur.findIndex((x) => x.product.uuid === l.product.uuid);
        if (i >= 0) cur[i] = { ...cur[i], qty: cur[i].qty + l.qty };
        else cur.push(l);
      }
      return { ...m, [tableUuid]: cur };
    });
  const setPendingQty = (tableUuid: string, productUuid: string, qty: number) =>
    setPendingMap((m) => ({
      ...m,
      [tableUuid]: (m[tableUuid] ?? []).flatMap((x) => (x.product.uuid !== productUuid ? [x] : qty > 0 ? [{ ...x, qty }] : [])),
    }));
  const sendPending = async () => {
    if (!selected || !pending.length || sending) return;
    const tbl = selected;
    setSending(true);
    const ok = await sendToKitchen(tbl, pending);
    setSending(false);
    if (ok) {
      setPendingMap((m) => ({ ...m, [tbl.uuid]: [] }));
      refresh();
    }
  };

  const { ctx, busyUuid, runAction, openOrder, sheets } = useOrderActions({
    orders,
    setOrders,
    refresh,
    now,
    skipPreparing: readPrefs().skipPreparing,
    fastMode: workSettings.fast_mode,
  });

  const jobs: KassaJob[] = computeJobs(tables, orders, minutesOf);
  const next = jobs[0];

  const openTable = (tb: TableModel, preset?: { product_uuid: string; quantity: number }[]) => {
    setSelectedUuid(tb.uuid);
    setModal({ table: tb, preset });
  };

  const runJob = (job: KassaJob) => {
    if (job.kind === 'accept' || job.kind === 'handOver') {
      const { primary } = getQueueActions(job.order, ctx);
      if (primary) void runAction(job.order, primary);
      else openOrder(job.order.uuid);
    } else if (job.kind === 'longTable') {
      setSelectedUuid(job.table.uuid);
    } else openTable(job.table);
  };

  /** «40 daqiqa» / «3 soat» / «12 kun» — kalitlarda «{m}dan beri» bo'lib qo'shiladi */
  const dur = (m: number) =>
    m < 60 ? t('k2.durMin', { n: m }) : m < 1440 ? t('k2.durHour', { n: Math.floor(m / 60) }) : t('k2.durDay', { n: Math.floor(m / 1440) });

  const jobText = (job: KassaJob) => {
    switch (job.kind) {
      case 'accept':
        return t('k2.jobAccept', { n: orderNo(job.order), m: dur(job.minutes) });
      case 'acceptTable':
        return t('k2.jobAcceptTable', { n: job.table.table_number, m: dur(job.minutes) });
      case 'serveTable':
        return t('k2.jobServe', { n: job.table.table_number });
      case 'handOver':
        return t('k2.jobHandOver', { n: orderNo(job.order) });
      case 'longTable':
        return t('k2.jobLong', { n: job.table.table_number, m: dur(job.minutes) });
    }
  };

  // Klaviatura: F2 — kiritish, F4 — to'lov, Enter — keyingi ish, 1…9 — zal, Esc — tanlovni olib tashlash
  const keys = useRef({ next, selected, runJob, openTable, tableHalls, busy: false, hasPending: false, sendPending: () => Promise.resolve() });
  useEffect(() => {
    keys.current = { next, selected, runJob, openTable, tableHalls, busy: !!modal || paletteOpen || payMode, hasPending: pending.length > 0, sendPending };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      if (k.busy || typingInField(e) || document.querySelector('[role="dialog"]')) return;
      if (e.key === 'F2') {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === 'F4' && k.selected?.current_order && !k.hasPending) {
        e.preventDefault();
        setPayFor(k.selected.uuid);
      } else if (e.key === 'Enter' && k.hasPending) {
        // Tanlangan stolda yuborilmagan taom bor — Enter avval ularni oshxonaga yuboradi
        e.preventDefault();
        void k.sendPending();
      } else if (e.key === 'Enter' && k.next) {
        e.preventDefault();
        k.runJob(k.next);
      } else if (/^[1-9]$/.test(e.key) && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const h = k.tableHalls[Number(e.key) - 1];
        if (h) setHallUuid(h.uuid);
      } else if (e.key === 'Escape') setSelectedUuid(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const backToOld = () => {
    setUiV2(false);
    navigate('/tables');
  };

  return (
    <div className="h-screen grid grid-cols-[1fr_392px] grid-rows-[56px_1fr_48px] bg-canvas text-ink overflow-hidden">
      {/* ---------- yuqori qator ---------- */}
      <header className="col-span-2 bg-surface border-b border-edge flex items-center gap-3.5 px-4">
        <div className="w-[34px] h-[34px] rounded-[10px] bg-brand grid place-items-center font-black text-on-brand shrink-0">
          {(getDisplayName(partner) || 'M').slice(0, 1).toUpperCase()}
        </div>
        <div className="leading-tight min-w-0">
          <div className="text-[14px] font-extrabold truncate max-w-[180px]">{getDisplayName(partner)}</div>
          <div className="text-[12px] font-semibold text-muted">{t('k2.kassa')}</div>
        </div>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="ml-5 flex-1 max-w-[520px] h-10 rounded-xl bg-field flex items-center gap-2.5 px-3 text-muted font-semibold cursor-text hover:bg-edge-strong/60 transition"
        >
          <Search className="w-[18px] h-[18px]" />
          <span>{t('k2.cmdPlaceholder')}</span>
          <Kbd className="ml-auto">F2</Kbd>
        </button>
        <Button variant="outline" size="sm" icon={<ShoppingBag className="w-4 h-4" />} onClick={() => navigate('/new-order')}>
          {t('k2.takeaway')}
        </Button>
        <div className="ml-auto flex items-center gap-4 text-[12.5px] font-bold">
          {statusItems.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                type="button"
                title={s.hint}
                onClick={s.action}
                disabled={!s.action}
                className={`flex items-center gap-1.5 ${TONE_TEXT[s.tone]} ${s.action ? 'cursor-pointer hover:underline' : ''}`}
              >
                <Icon className="w-4 h-4" />
                <span className="max-w-[220px] truncate">{s.text}</span>
              </button>
            );
          })}
          <button type="button" onClick={backToOld} className="flex items-center gap-1 text-muted hover:text-ink cursor-pointer border-l border-edge pl-4">
            <Undo2 className="w-4 h-4" />
            {t('k2.oldKassa')}
          </button>
        </div>
      </header>

      {/* ---------- zal va tasma ---------- */}
      <main className="px-4 py-3.5 flex flex-col gap-3.5 overflow-y-auto min-h-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          {tableHalls.map((h, i) => {
            const inHall = tables.filter((tb) => tb.hall === h.uuid);
            const busy = inHall.filter((tb) => tb.current_order).length;
            const on = h.uuid === activeHall;
            return (
              <button
                key={h.uuid}
                type="button"
                onClick={() => setHallUuid(h.uuid)}
                className={`h-[38px] px-3.5 rounded-xl font-extrabold text-[14px] flex items-center gap-2 border cursor-pointer transition ${
                  on ? 'bg-ink text-white border-ink' : 'bg-surface text-ink border-edge hover:border-edge-strong'
                }`}
              >
                {h.name}
                <span className={`text-[12px] font-bold ${on ? 'text-white/70' : 'text-muted'}`}>
                  {busy}/{inHall.length}
                </span>
                {i < 9 && <Kbd className={on ? 'opacity-70' : ''}>{i + 1}</Kbd>}
              </button>
            );
          })}
          <div className="ml-auto flex gap-3 text-[12px] font-bold text-muted">
            <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-[3px] bg-success" />{t('k2.legendOk')}</span>
            <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-[3px] bg-warning" />{t('k2.legendWarn')}</span>
            <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-[3px] bg-danger" />{t('k2.legendBad')}</span>
          </div>
        </div>

        {stale && <div className="text-[12.5px] font-bold text-warning-ink">{t('k2.stale')}</div>}

        {state === 'loading' ? (
          <StateView state="loading" />
        ) : state === 'error' ? (
          <StateView state="error" error={error} onRetry={refresh} />
        ) : visibleTables.length === 0 ? (
          <StateView state="empty" title={t('k2.noTables')} text={t('k2.noTablesHint')} />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5">
            {visibleTables.map((tb) => (
              <TableTile
                key={tb.uuid}
                table={tb}
                minutes={tableMinutes(tb)}
                selected={tb.uuid === selectedUuid}
                onClick={() => setSelectedUuid(tb.uuid)}
                onOpen={() => openTable(tb)}
              />
            ))}
          </div>
        )}

        <ServiceLane orders={orders} now={now} ctx={ctx} busyUuid={busyUuid} onAction={(o, a) => void runAction(o, a)} onOpen={openOrder} />
      </main>

      {/* ---------- o'ng panel: hisob ---------- */}
      <BillPanel
        table={selected}
        minutes={tableMinutes(selected)}
        pending={pending}
        sending={sending}
        payMode={payMode}
        onPendingQty={(productUuid, qty) => selected && setPendingQty(selected.uuid, productUuid, qty)}
        onSend={() => void sendPending()}
        onAdd={() => setPaletteOpen(true)}
        onPayMode={(on) => setPayFor(on && selected ? selected.uuid : null)}
        onOpenOld={() => {
          if (!selected) return;
          // Yuborilmagan taomlar eski oynaga ko'chadi (u yerda yuboriladi) — bu yerda ikki marta qolmasin
          openTable(selected, pending.map((l) => ({ product_uuid: l.product.uuid, quantity: l.qty })));
          setPendingMap((m) => ({ ...m, [selected.uuid]: [] }));
        }}
        onChanged={refresh}
      />

      {/* ---------- keyingi ish ---------- */}
      <footer className="col-span-2 bg-ink text-white flex items-center gap-3 px-4 text-[14px] min-w-0">
        {pending.length > 0 && selected ? (
          <>
            <button
              type="button"
              onClick={() => void sendPending()}
              className="flex items-center gap-1.5 bg-brand text-on-brand rounded-lg px-2.5 h-7 font-black text-[12.5px] cursor-pointer shrink-0"
            >
              <CornerDownLeft className="w-3.5 h-3.5" /> Enter
            </button>
            <b className="truncate">{t('k2.enterSends', { n: t('table.n', { n: selected.table_number }) })}</b>
          </>
        ) : next ? (
          <>
            <button
              type="button"
              onClick={() => runJob(next)}
              className="flex items-center gap-1.5 bg-brand text-on-brand rounded-lg px-2.5 h-7 font-black text-[12.5px] cursor-pointer shrink-0"
            >
              <CornerDownLeft className="w-3.5 h-3.5" /> Enter
            </button>
            <span className="text-white/70 shrink-0">{t('k2.nextJob')}</span>
            <b className="truncate">{jobText(next)}</b>
            <div className="ml-auto flex gap-2 shrink-0">
              {jobs.slice(1, 4).map((j, i) => (
                <button key={i} type="button" onClick={() => runJob(j)} className="bg-white/10 hover:bg-white/15 rounded-lg px-2.5 h-8 text-[12.5px] font-bold text-white/85 cursor-pointer max-w-[230px] truncate">
                  {jobText(j)}
                </button>
              ))}
              {jobs.length > 4 && <span className="bg-white/10 rounded-lg px-2.5 h-8 grid place-items-center text-[12.5px] font-bold">+{jobs.length - 4}</span>}
            </div>
          </>
        ) : (
          <span className="text-white/70 font-semibold">{t('k2.noJobs')}</span>
        )}
      </footer>

      {paletteOpen && (
      <CommandPalette
        products={products}
        targetLabel={selected ? t('table.n', { n: selected.table_number }) : null}
        onClose={() => setPaletteOpen(false)}
        onSubmit={(lines) => {
          setPaletteOpen(false);
          if (selected) addPending(selected.uuid, lines.map((l) => ({ product: l.product, qty: l.qty })));
        }}
      />
      )}

      {modal && (
        <TableOrderModal
          key={modal.table.uuid}
          table={modal.table}
          preset={modal.preset}
          onClose={(changed) => {
            setModal(null);
            if (changed) refresh();
          }}
        />
      )}
      {sheets}
    </div>
  );
};

export default KassaPage;
