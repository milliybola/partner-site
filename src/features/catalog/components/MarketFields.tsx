import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, Input, Select } from '../../../core/ui';
import type { AttributeTemplate } from '../services/catalogApi';
import { WARRANTY_PRESETS, completeness, customRow } from './marketForm';
import type { CustomRow, MarketState } from './marketForm';

/**
 * MilliyMarket tovar formasi bloklari: xususiyatlar (kategoriya shablonidan), kafolat, qaytarish va
 * "kartaning to'liqligi" ko'rsatkichi. Holat ota formada (ProductFormModal) saqlanadi.
 */

function TemplateInput({ t, value, onChange }: { t: AttributeTemplate; value: string; onChange: (v: string) => void }) {
  const label = `${t.name}${t.unit ? `, ${t.unit}` : ''}${t.required ? ' *' : ''}`;
  if (t.kind === 'CHOICE' || t.kind === 'BOOL') {
    const options = t.kind === 'BOOL' ? ['Ha', "Yo'q"] : t.choices;
    return (
      <Select label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">— tanlang —</option>
        {value && !options.includes(value) && <option value={value}>{value}</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </Select>
    );
  }
  return (
    <Input
      label={label}
      value={value}
      inputMode={t.kind === 'NUMBER' ? 'decimal' : undefined}
      onChange={(e) => onChange(e.target.value)}
      maxLength={200}
      placeholder={t.kind === 'NUMBER' ? 'son' : ''}
    />
  );
}

export const MarketFields: React.FC<{
  state: MarketState;
  onChange: (next: MarketState) => void;
  template: AttributeTemplate[];
  templateLoading: boolean;
  categoryChosen: boolean;
  brand: string;
  description: string;
  returnRule: string | null;
  error?: string;
}> = ({ state, onChange, template, templateLoading, categoryChosen, brand, description, returnRule, error }) => {
  const set = (patch: Partial<MarketState>) => onChange({ ...state, ...patch });
  const setValue = (uuid: string, v: string) => set({ values: { ...state.values, [uuid]: v } });
  const setCustom = (key: string, patch: Partial<CustomRow>) =>
    set({ custom: state.custom.map((c) => (c.key === key ? { ...c, ...patch } : c)) });
  // Brend formaning yuqorisida yoziladi — shablondagi «Brend» maydoni takrorlanmaydi
  const fields = template.filter((t) => t.name.trim().toLowerCase() !== 'brend');
  const { percent, checks } = completeness(state, template, brand, description);
  const custom = !WARRANTY_PRESETS.includes(state.warranty);

  return (
    <>
      {/* Xususiyatlar */}
      <div className="rounded-2xl border border-edge p-4 space-y-3">
        <div>
          <h3 className="text-[14px] font-extrabold text-ink">Xususiyatlar</h3>
          <p className="text-[12px] text-muted mt-0.5">
            {categoryChosen
              ? "Turkum shablonidan olindi. * — majburiy: to'ldirilmasa tovar MilliyMarket lentasida pastroqda chiqadi."
              : 'Avval turkumni tanlang — maydonlar o‘zi chiqadi.'}
          </p>
        </div>
        {templateLoading ? (
          <p className="text-[13px] text-muted">Yuklanmoqda…</p>
        ) : (
          fields.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {fields.map((t) => (
                <TemplateInput key={t.uuid} t={t} value={state.values[t.uuid] || ''} onChange={(v) => setValue(t.uuid, v)} />
              ))}
            </div>
          )
        )}
        {state.custom.map((c) => (
          <div key={c.key} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
            <Input label="Nomi" value={c.name} onChange={(e) => setCustom(c.key, { name: e.target.value })} placeholder="Qutida" maxLength={80} />
            <Input label="Qiymati" value={c.value} onChange={(e) => setCustom(c.key, { value: e.target.value })} placeholder="Kabel, qo'llanma" maxLength={200} />
            <button
              type="button"
              aria-label="Qatorni o'chirish"
              onClick={() => set({ custom: state.custom.filter((x) => x.key !== c.key) })}
              className="h-11 w-11 flex items-center justify-center rounded-xl text-danger-ink hover:bg-danger-soft"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
        <Button type="button" variant="secondary" size="sm" onClick={() => set({ custom: [...state.custom, customRow()] })}>
          <Plus className="w-4 h-4" /> Xususiyat qo‘shish
        </Button>
        {error && <p className="text-[12px] font-medium text-danger-ink">{error}</p>}
      </div>

      {/* Kafolat va qaytarish */}
      <div className="rounded-2xl border border-edge p-4 space-y-3">
        <h3 className="text-[14px] font-extrabold text-ink">Kafolat va qaytarish</h3>
        <div className="flex flex-wrap gap-2">
          {[
            ['', "Yo'q"],
            ['3', '3 oy'],
            ['6', '6 oy'],
            ['12', '12 oy'],
          ].map(([v, l]) => (
            <button
              key={v || 'none'}
              type="button"
              onClick={() => set({ warranty: v })}
              className={`h-10 px-4 rounded-xl text-[13px] font-bold border ${
                state.warranty === v ? 'bg-brand-soft border-brand text-brand' : 'border-edge text-ink hover:bg-field'
              }`}
            >
              {l}
            </button>
          ))}
          <button
            type="button"
            onClick={() => set({ warranty: custom ? state.warranty : '24' })}
            className={`h-10 px-4 rounded-xl text-[13px] font-bold border ${custom ? 'bg-brand-soft border-brand text-brand' : 'border-edge text-ink hover:bg-field'}`}
          >
            Boshqa
          </button>
        </div>
        {custom && (
          <Input
            label="Kafolat (oy)"
            type="number"
            inputMode="numeric"
            min={1}
            max={120}
            value={state.warranty}
            onChange={(e) => set({ warranty: e.target.value.replace(/[^\d]/g, '') })}
          />
        )}
        {state.warranty && (
          <Input
            label="Kafolat sharti (ixtiyoriy)"
            value={state.warrantyNote}
            onChange={(e) => set({ warrantyNote: e.target.value })}
            placeholder="Zavod nuqsoni bo'lsa — almashtiramiz yoki ta'mirlaymiz"
            maxLength={200}
          />
        )}
        <label className="flex items-start gap-3 pt-1 cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-[var(--color-brand,#16A34A)]"
            checked={state.nonReturnable}
            onChange={(e) => set({ nonReturnable: e.target.checked })}
          />
          <span className="text-[13px] text-ink">
            <b>Bu tovar qaytarilmaydi</b>
            <span className="block text-muted">
              {returnRule ? `Belgilanmasa do'kon qoidasi amal qiladi: ${returnRule}` : "Do'kon qoidasi Profil › Qaytarish qoidasida belgilanadi"}
            </span>
          </span>
        </label>
      </div>

      {/* To'liqlik */}
      <div className="rounded-2xl border border-edge p-4">
        <div className="flex items-center justify-between text-[14px] font-extrabold">
          <span className="text-ink">Tovar kartasi qanchalik to'liq</span>
          <span className={percent >= 80 ? 'text-brand' : percent >= 50 ? 'text-[#B45309]' : 'text-danger-ink'}>{percent}%</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-field overflow-hidden">
          <div className={`h-full ${percent >= 80 ? 'bg-brand' : 'bg-[#F59E0B]'}`} style={{ width: `${percent}%` }} />
        </div>
        <ul className="mt-3 space-y-1">
          {checks.map((c) => (
            <li key={c.text} className={`text-[12.5px] flex gap-2 ${c.ok ? 'text-ink' : 'text-muted'}`}>
              <span className={c.ok ? 'text-brand font-extrabold' : ''}>{c.ok ? '✓' : '○'}</span>
              {c.text}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
};
