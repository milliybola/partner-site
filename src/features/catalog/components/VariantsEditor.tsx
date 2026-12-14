import React, { useState } from 'react';
import { ImagePlus, Plus, X } from 'lucide-react';
import { Button, Input, Switch } from '../../../core/ui';
import { MAX_AXES, combos, emptyRow, hasVariants, imageFor, rowKey, rowOf } from './variantForm';
import type { VariantRow, VariantState } from './variantForm';

/**
 * MilliyMarket variantlari (rang, o'lcham): sotuvchi o'qlar qiymatlarini yozadi — tizim barcha juftliklar
 * jadvalini tuzadi; har juftlik — alohida tovar (o'z narxi, qoldig'i, artikuli, shtrix-kodi).
 * Rasmlar 1-o'q (odatda rang) bo'yicha yuklanadi.
 */

const SUGGEST = ['Rang', "O'lcham", 'Xotira', 'Hajm'];

const ValuesInput: React.FC<{
  values: string[];
  onChange: (v: string[]) => void;
  placeholder: string;
}> = ({ values, onChange, placeholder }) => {
  const [text, setText] = useState('');
  const add = () => {
    const parts = text
      .split(',')
      .map((s) => s.trim().slice(0, 60))
      .filter(Boolean);
    const next = [...values];
    for (const p of parts) if (!next.some((x) => x.toLowerCase() === p.toLowerCase())) next.push(p);
    onChange(next);
    setText('');
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5 min-h-[44px] rounded-xl border border-edge-strong bg-surface px-2 py-1.5">
      {values.map((v) => (
        <span key={v} className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-lg bg-field text-[13px] font-semibold text-ink">
          {v}
          <button
            type="button"
            aria-label={`${v} ni olib tashlash`}
            onClick={() => onChange(values.filter((x) => x !== v))}
            className="w-5 h-5 flex items-center justify-center rounded text-muted hover:text-danger-ink"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </span>
      ))}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            add();
          } else if (e.key === 'Backspace' && !text && values.length) onChange(values.slice(0, -1));
        }}
        onBlur={add}
        placeholder={values.length ? '+ qiymat' : placeholder}
        className="flex-1 min-w-[110px] h-7 bg-transparent outline-none text-[14px] text-ink placeholder:text-subtle"
      />
    </div>
  );
};

const cell =
  'h-9 w-full rounded-lg border border-edge-strong bg-surface px-2 text-[13.5px] text-ink outline-none focus:border-brand disabled:bg-field disabled:text-subtle';

export const VariantsEditor: React.FC<{
  state: VariantState;
  onChange: (s: VariantState) => void;
  error?: string;
}> = ({ state, onChange, error }) => {
  const [bulkPrice, setBulkPrice] = useState('');
  const [bulkStock, setBulkStock] = useState('');
  const on = hasVariants(state);
  const list = combos(state);
  const firstAxis = state.axes[0];

  const setAxes = (axes: VariantState['axes']) => onChange({ ...state, axes });
  const setRow = (values: string[], patch: Partial<VariantRow>) =>
    onChange({
      ...state,
      rows: {
        ...state.rows,
        [rowKey(values)]: { ...rowOf(state, values), ...patch },
      },
    });
  const applyBulk = () => {
    const rows = { ...state.rows };
    for (const c of list) {
      const r = rowOf(state, c);
      if (!r.enabled) continue;
      rows[rowKey(c)] = {
        ...r,
        ...(bulkPrice ? { price: bulkPrice } : {}),
        ...(bulkStock !== '' ? { stock: bulkStock } : {}),
      };
    }
    onChange({ ...state, rows });
  };

  return (
    <div className="rounded-2xl border border-edge p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[14px] font-extrabold text-ink">Variantlar (rang, o‘lcham)</h3>
          <p className="text-[12px] text-muted mt-0.5">
            Masalan Rang: Ko‘k, Kumush va Xotira: 128 GB, 256 GB. Har bir juftlik — alohida tovar: o‘z narxi, qoldig‘i, artikuli. Mijoz
            rangni rasm bo‘yicha, o‘lchamni tugma bilan tanlaydi.
          </p>
        </div>
        {state.axes.length < MAX_AXES && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setAxes([...state.axes, { name: state.axes.length ? '' : 'Rang', values: [] }])}
          >
            <Plus className="w-4 h-4" /> {state.axes.length ? 'Yana tur' : 'Variant qo‘shish'}
          </Button>
        )}
      </div>

      {state.axes.map((axis, i) => (
        <div key={i} className="grid grid-cols-1 sm:grid-cols-[170px_1fr_auto] gap-2 items-start">
          <div>
            <Input
              label={i === 0 ? 'Tur' : undefined}
              value={axis.name}
              onChange={(e) => setAxes(state.axes.map((a, j) => (j === i ? { ...a, name: e.target.value.slice(0, 40) } : a)))}
              placeholder={SUGGEST[i] || 'Tur'}
              list="variant-axis-suggest"
            />
          </div>
          <div>
            {i === 0 && <span className="block text-[13px] font-semibold text-ink mb-1.5">Qiymatlar (Enter yoki vergul bilan)</span>}
            <ValuesInput
              values={axis.values}
              onChange={(values) => setAxes(state.axes.map((a, j) => (j === i ? { ...a, values } : a)))}
              placeholder={i === 0 ? "Ko'k, Kumush, Qora" : '128 GB, 256 GB'}
            />
          </div>
          <button
            type="button"
            aria-label="Turni olib tashlash"
            onClick={() => setAxes(state.axes.filter((_, j) => j !== i))}
            className={`h-11 w-11 flex items-center justify-center rounded-xl text-danger-ink hover:bg-danger-soft ${i === 0 ? 'sm:mt-[26px]' : ''}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
      <datalist id="variant-axis-suggest">
        {SUGGEST.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {on && (
        <>
          <div className="flex flex-wrap items-end gap-2 rounded-xl bg-field p-2.5">
            <span className="text-[12.5px] font-semibold text-muted self-center mr-1">Hammasiga birdan:</span>
            <input
              className={`${cell} !w-36`}
              inputMode="numeric"
              placeholder="Narx, so'm"
              value={bulkPrice}
              onChange={(e) => setBulkPrice(e.target.value.replace(/[^\d]/g, ''))}
            />
            <input
              className={`${cell} !w-28`}
              inputMode="numeric"
              placeholder="Qoldiq"
              value={bulkStock}
              onChange={(e) => setBulkStock(e.target.value.replace(/[^\d]/g, ''))}
            />
            <Button type="button" variant="secondary" size="sm" onClick={applyBulk} disabled={!bulkPrice && bulkStock === ''}>
              Qo‘llash
            </Button>
          </div>

          <div className="overflow-x-auto -mx-1">
            <table className="w-full min-w-[720px] text-[13.5px]">
              <thead>
                <tr className="text-left text-[12px] text-muted">
                  <th className="font-bold px-1 pb-2">Variant</th>
                  <th className="font-bold px-1 pb-2 w-[120px]">Narx, so‘m</th>
                  <th className="font-bold px-1 pb-2 w-[120px]">Chegirmali</th>
                  <th className="font-bold px-1 pb-2 w-[80px]">Qoldiq</th>
                  <th className="font-bold px-1 pb-2 w-[130px]">Artikul</th>
                  <th className="font-bold px-1 pb-2 w-[130px]">Shtrix-kod</th>
                  <th className="font-bold px-1 pb-2 w-[64px]">Sotuvda</th>
                </tr>
              </thead>
              <tbody>
                {list.map((c) => {
                  const r = rowOf(state, c);
                  return (
                    <tr key={rowKey(c)} className="border-t border-edge">
                      <td className={`px-1 py-1.5 ${r.enabled ? 'text-ink' : 'text-subtle'}`}>
                        <b>{c[0]}</b>
                        {c.slice(1).map((v) => ` · ${v}`)}
                        {r.isMain && <span className="ml-1.5 text-[11px] font-bold text-brand">asosiy</span>}
                      </td>
                      <td className="px-1 py-1.5">
                        <input
                          className={cell}
                          disabled={!r.enabled}
                          inputMode="numeric"
                          value={r.price}
                          placeholder="0"
                          onChange={(e) =>
                            setRow(c, {
                              price: e.target.value.replace(/[^\d]/g, ''),
                            })
                          }
                        />
                      </td>
                      <td className="px-1 py-1.5">
                        <input
                          className={cell}
                          disabled={!r.enabled}
                          inputMode="numeric"
                          value={r.sale}
                          placeholder="—"
                          onChange={(e) =>
                            setRow(c, {
                              sale: e.target.value.replace(/[^\d]/g, ''),
                            })
                          }
                        />
                      </td>
                      <td className="px-1 py-1.5">
                        <input
                          className={cell}
                          disabled={!r.enabled}
                          inputMode="numeric"
                          value={r.stock}
                          onChange={(e) =>
                            setRow(c, {
                              stock: e.target.value.replace(/[^\d]/g, ''),
                            })
                          }
                        />
                      </td>
                      <td className="px-1 py-1.5">
                        <input
                          className={cell}
                          disabled={!r.enabled}
                          value={r.sku}
                          maxLength={64}
                          onChange={(e) => setRow(c, { sku: e.target.value })}
                        />
                      </td>
                      <td className="px-1 py-1.5">
                        <input
                          className={cell}
                          disabled={!r.enabled}
                          value={r.barcode}
                          maxLength={64}
                          onChange={(e) => setRow(c, { barcode: e.target.value })}
                        />
                      </td>
                      <td className="px-1 py-1.5">
                        <Switch
                          checked={r.enabled}
                          onChange={(v) =>
                            setRow(c, {
                              ...(r.uuid || r.price ? {} : emptyRow()),
                              enabled: v,
                            })
                          }
                          label="Sotuvda"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {firstAxis && firstAxis.values.length > 0 && (
            <div>
              <h4 className="text-[13px] font-extrabold text-ink">Rasmlar — «{firstAxis.name || 'Rang'}» bo‘yicha</h4>
              <p className="text-[12px] text-muted mt-0.5 mb-2">
                Shu rangdagi barcha variantlarga qo‘yiladi. Rasm bo‘lmasa — tovarning asosiy rasmi ko‘rinadi.
              </p>
              <div className="flex flex-wrap gap-3">
                {firstAxis.values.map((v) => {
                  const file = state.images[v];
                  const src = file ? URL.createObjectURL(file) : imageFor(state, v);
                  return (
                    <label key={v} className="w-[92px] cursor-pointer">
                      <div className="w-[92px] h-[92px] rounded-xl bg-field border-2 border-dashed border-edge-strong overflow-hidden flex items-center justify-center hover:border-brand/40">
                        {src ? (
                          <img src={src} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <ImagePlus className="w-6 h-6 text-subtle" />
                        )}
                      </div>
                      <div className="mt-1 text-[12.5px] font-semibold text-ink truncate text-center">{v}</div>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f && f.type.startsWith('image/') && f.size <= 5 * 1024 * 1024)
                            onChange({
                              ...state,
                              images: { ...state.images, [v]: f },
                            });
                        }}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
      {error && <p className="text-[12px] font-medium text-danger-ink">{error}</p>}
    </div>
  );
};
