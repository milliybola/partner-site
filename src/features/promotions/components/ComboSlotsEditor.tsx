import React, { useMemo } from 'react';
import { ChevronDown, ChevronUp, Copy, ImageOff, Plus, Trash2 } from 'lucide-react';
import { Button, IconButton, Select } from '../../../core/ui';
import { formatMoney } from '../../../core/lib/format';
import type { CatalogProduct } from '../services/promotionsApi';
import { copyName, emptySlot, menuPrice, newKey, sizeGroup, sizeOf } from './comboSlots';
import type { ComboSlot, SlotChoice } from './comboSlots';

/** Kombo uyalari tahrirlovchisi (partner panel, set oynasi ichida). */
export const ComboSlotsEditor: React.FC<{
  slots: ComboSlot[];
  onChange: (slots: ComboSlot[]) => void;
  products: CatalogProduct[];
  error?: string;
}> = ({ slots, onChange, products, error }) => {
  const singles = useMemo(() => products.filter((p) => p.kind === 'SINGLE'), [products]);
  const categories = useMemo(() => Array.from(new Set(singles.map((p) => p.categoryName).filter(Boolean))), [singles]);
  const byUuid = useMemo(() => new Map(products.map((p) => [p.uuid, p])), [products]);

  const patch = (key: string, next: Partial<ComboSlot>) => onChange(slots.map((s) => (s.key === key ? { ...s, ...next } : s)));
  const patchChoices = (slot: ComboSlot, fn: (c: Record<string, SlotChoice>) => Record<string, SlotChoice>) =>
    patch(slot.key, { choices: fn({ ...slot.choices }) });

  const toggleProduct = (slot: ComboSlot, uuid: string) =>
    patchChoices(slot, (c) => {
      if (c[uuid]) {
        const wasDefault = c[uuid].isDefault;
        delete c[uuid];
        const rest = Object.keys(c);
        if (wasDefault && rest.length) c[rest[0]] = { ...c[rest[0]], isDefault: true };
      } else {
        c[uuid] = { extra: '', isDefault: Object.keys(c).length === 0 };
      }
      return c;
    });

  const setDefault = (slot: ComboSlot, uuid: string) =>
    patchChoices(slot, (c) => {
      Object.keys(c).forEach((k) => { c[k] = { ...c[k], isDefault: k === uuid }; });
      return c;
    });

  const copySlot = (slot: ComboSlot) => {
    const choices: Record<string, SlotChoice> = {};
    Object.entries(slot.choices).forEach(([k, c]) => { choices[k] = { extra: c.extra, isDefault: c.isDefault }; });
    const copy: ComboSlot = { ...slot, key: newKey(), uuid: undefined, name: copyName(slot.name, slots), choices, open: false };
    const i = slots.findIndex((s) => s.key === slot.key);
    const next = [...slots];
    next.splice(i + 1, 0, copy);
    onChange(next);
  };

  const addSlot = () => {
    const last = slots[slots.length - 1];
    const name = last ? copyName(last.name, slots) : '1-pitsa';
    onChange([...slots.map((s) => ({ ...s, open: false })), emptySlot(name, last?.category || '', last?.size || '')]);
  };

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-[15px] font-extrabold text-ink">Uyalar — mijoz tanlaydi</h3>
        <p className="text-[13px] text-muted mt-0.5">
          Har bir uyadan bittadan tanlanadi; bir xil mahsulotni bir necha uyada tanlash mumkin. Ixtiyoriy — oddiy set uchun bo'sh qoldiring.
        </p>
      </div>

      {slots.map((slot) => {
        const chosen = Object.keys(slot.choices);
        const def = chosen.find((k) => slot.choices[k].isDefault);
        if (!slot.open) {
          return (
            <div key={slot.key} className="flex flex-wrap items-center gap-2.5 border border-edge rounded-2xl px-3.5 py-3">
              <span className="text-[14px] font-extrabold text-ink">{slot.name || 'Nomsiz uya'}</span>
              <span className="text-[13px] text-muted">
                {chosen.length} ta mahsulot{slot.size ? ` · ${slot.size}` : ''}
                {def ? ` · standart: ${byUuid.get(def)?.name || '—'}` : ''}
              </span>
              <span className="flex-1" />
              <Button size="sm" variant="secondary" icon={<Copy className="w-4 h-4" />} onClick={() => copySlot(slot)}>
                Nusxalash
              </Button>
              <Button size="sm" variant="secondary" icon={<ChevronDown className="w-4 h-4" />} onClick={() => patch(slot.key, { open: true })}>
                Ochish
              </Button>
            </div>
          );
        }

        const inCategory = singles.filter((p) => !slot.category || p.categoryName === slot.category);
        const rows = [...inCategory, ...chosen.map((u) => byUuid.get(u)).filter((p): p is CatalogProduct => !!p && !inCategory.includes(p))];
        const sizes = Array.from(new Set(inCategory.flatMap((p) => sizeGroup(p)?.options.map((o) => o.name) || [])));

        return (
          <div key={slot.key} className="border-2 border-brand rounded-2xl overflow-hidden">
            <div className="flex flex-wrap items-end gap-2.5 px-3.5 py-3 bg-brand-soft/40">
              <label className="flex flex-col gap-1 text-[12px] font-bold text-muted">
                Uya nomi
                <input
                  value={slot.name}
                  onChange={(e) => patch(slot.key, { name: e.target.value })}
                  placeholder="1-pitsa"
                  className="h-10 w-36 rounded-xl border border-edge bg-surface px-3 text-[14px] font-bold text-ink"
                />
              </label>
              <Select
                label="Turkum"
                value={slot.category}
                onChange={(e) => patch(slot.key, { category: e.target.value, size: '' })}
                containerClassName="w-44"
              >
                <option value="">Barcha turkumlar</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
              {sizes.length > 0 && (
                <Select label="O'lcham" value={slot.size} onChange={(e) => patch(slot.key, { size: e.target.value })} containerClassName="w-36">
                  <option value="">Tanlanmagan</option>
                  {sizes.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              )}
              <span className="flex-1" />
              <Button size="sm" variant="outline" icon={<Copy className="w-4 h-4" />} onClick={() => copySlot(slot)}>
                Uyani nusxalash
              </Button>
              <IconButton label="Uyani o'chirish" variant="danger-soft" onClick={() => onChange(slots.filter((s) => s.key !== slot.key))}>
                <Trash2 className="w-4 h-4" />
              </IconButton>
              <IconButton label="Yig'ish" onClick={() => patch(slot.key, { open: false })}>
                <ChevronUp className="w-4 h-4" />
              </IconButton>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[540px]">
                <div className="grid grid-cols-[56px_minmax(0,2fr)_minmax(0,1fr)_120px_72px] gap-2.5 px-3.5 py-2 text-[11px] font-extrabold text-muted tracking-wide border-b border-edge">
                  <span>KIRADI</span><span>MAHSULOT</span><span>MENYU NARXI</span><span>QO'SHIMCHA</span><span>STANDART</span>
                </div>
                {rows.length === 0 && <div className="px-3.5 py-4 text-[13px] text-muted">Bu turkumda mahsulot yo'q</div>}
                {rows.map((p) => {
                  const c = slot.choices[p.uuid];
                  const noSize = !!slot.size && !!sizeGroup(p) && !sizeOf(p, slot.size);
                  return (
                    <div
                      key={p.uuid}
                      className={`grid grid-cols-[56px_minmax(0,2fr)_minmax(0,1fr)_120px_72px] gap-2.5 items-center px-3.5 py-1.5 min-h-12 border-b border-edge/60 ${c ? '' : 'opacity-60'}`}
                    >
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-[rgb(var(--color-brand))]"
                        checked={!!c}
                        disabled={noSize && !c}
                        onChange={() => toggleProduct(slot, p.uuid)}
                        aria-label={`${p.name} kiradi`}
                      />
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-field overflow-hidden flex items-center justify-center shrink-0">
                          {p.image ? <img src={p.image} alt="" className="w-full h-full object-cover" /> : <ImageOff className="w-4 h-4 text-subtle" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-ink truncate">{p.name}</div>
                          {noSize && <div className="text-[11.5px] text-warning-ink">«{slot.size}» o'lchami yo'q</div>}
                          {!p.is_available && <div className="text-[11.5px] text-warning-ink">Hozir sotuvda yo'q</div>}
                        </div>
                      </div>
                      <span className="text-[13.5px] text-muted">{formatMoney(menuPrice(p, slot.size))}</span>
                      <input
                        inputMode="numeric"
                        value={c?.extra ?? ''}
                        disabled={!c}
                        placeholder="0"
                        onChange={(e) => patchChoices(slot, (all) => ({ ...all, [p.uuid]: { ...all[p.uuid], extra: e.target.value.replace(/[^\d]/g, '') } }))}
                        aria-label={`${p.name} qo'shimcha narx`}
                        className="h-9 w-full rounded-lg border border-edge bg-surface px-2.5 text-[13.5px] text-ink disabled:bg-field"
                      />
                      <input
                        type="radio"
                        name={`default-${slot.key}`}
                        className="h-5 w-5 accent-[rgb(var(--color-brand))]"
                        checked={!!c?.isDefault}
                        disabled={!c}
                        onChange={() => setDefault(slot, p.uuid)}
                        aria-label={`${p.name} standart`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}

      {error && <p className="text-[13px] font-semibold text-danger">{error}</p>}

      <Button variant="outline" icon={<Plus className="w-4 h-4" />} onClick={addSlot}>
        Uya qo'shish
      </Button>
    </div>
  );
};
