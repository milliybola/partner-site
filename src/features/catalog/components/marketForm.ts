import type { AttributeTemplate, ProductAttribute } from '../services/catalogApi';

/** MilliyMarket tovar formasi holati va yordamchilari (MarketFields va ProductFormModal uchun) */

export interface CustomRow {
  key: string;
  name: string;
  value: string;
}

export interface MarketState {
  /** Shablon maydonlari qiymatlari: uuid → qiymat */
  values: Record<string, string>;
  /** Sotuvchining o'z qatorlari */
  custom: CustomRow[];
  /** '' — kafolat yo'q, aks holda oylar soni */
  warranty: string;
  warrantyNote: string;
  nonReturnable: boolean;
}

export const DESCRIPTION_MAX = 5000;
export const WARRANTY_PRESETS = ['', '3', '6', '12'];

let seq = 0;
export const customRow = (name = '', value = ''): CustomRow => ({ key: `c${++seq}`, name, value });

export const emptyMarket = (): MarketState => ({ values: {}, custom: [], warranty: '', warrantyNote: '', nonReturnable: false });

/** Tovarning saqlangan xususiyatlarini shablonga joylaydi: shablon maydoni (uuid yoki nom bo'yicha) yoki o'z qatori */
export function marketFromProduct(
  p: { attributes?: ProductAttribute[]; warranty_months?: number | null; warranty_note?: string; non_returnable?: boolean } | null | undefined,
  template: AttributeTemplate[],
): MarketState {
  const values: Record<string, string> = {};
  const custom: CustomRow[] = [];
  for (const a of p?.attributes || []) {
    const t = template.find((x) => x.uuid === a.attribute) || template.find((x) => x.name.trim().toLowerCase() === a.name.trim().toLowerCase());
    if (t) values[t.uuid] = a.value;
    else custom.push(customRow(a.name, a.value));
  }
  return {
    values,
    custom,
    warranty: p?.warranty_months ? String(p.warranty_months) : '',
    warrantyNote: p?.warranty_note || '',
    nonReturnable: !!p?.non_returnable,
  };
}

/** Saqlash uchun: shablon tartibida, keyin o'z qatorlari; bo'sh qiymatlar tushib qoladi */
export function marketAttributes(state: MarketState, template: AttributeTemplate[]): ProductAttribute[] {
  const rows: ProductAttribute[] = [];
  for (const t of template) {
    const v = (state.values[t.uuid] || '').trim();
    if (v) rows.push({ attribute: t.uuid, name: t.name, value: v });
  }
  for (const c of state.custom) {
    if (c.name.trim() && c.value.trim()) rows.push({ attribute: null, name: c.name.trim(), value: c.value.trim() });
  }
  return rows;
}

/** Formani tekshirish: son maydonlari, o'z qatorlarida nom/qiymat juftligi */
export function validateMarket(state: MarketState, template: AttributeTemplate[]): string | null {
  for (const t of template) {
    const v = (state.values[t.uuid] || '').trim();
    if (v && t.kind === 'NUMBER' && !Number.isFinite(Number(v.replace(',', '.').replace(/\s/g, '')))) return `«${t.name}» — son kiriting`;
  }
  for (const c of state.custom) {
    if (c.name.trim() && !c.value.trim()) return `«${c.name.trim()}» qiymatini yozing yoki qatorni o'chiring`;
    if (!c.name.trim() && c.value.trim()) return `«${c.value.trim()}» uchun xususiyat nomini yozing`;
  }
  if (state.warranty && !(Number.isInteger(Number(state.warranty)) && Number(state.warranty) > 0 && Number(state.warranty) <= 120)) {
    return 'Kafolat 1 dan 120 oygacha';
  }
  return null;
}

interface Check {
  ok: boolean;
  text: string;
}

/** Kartaning to'liqligi: majburiy xususiyatlar, brend, tavsif, kafolat, xususiyatlar soni */
export function completeness(state: MarketState, template: AttributeTemplate[], brand: string, description: string): { percent: number; checks: Check[] } {
  const missing = template.filter((t) => t.required && !(state.values[t.uuid] || '').trim() && !(t.name.trim().toLowerCase() === 'brend' && brand.trim()));
  const filled = marketAttributes(state, template).length + (brand.trim() ? 1 : 0);
  const checks: Check[] = [
    { ok: missing.length === 0, text: missing.length === 0 ? "Majburiy xususiyatlar to'ldirilgan" : `To'ldiring: ${missing.map((m) => m.name).join(', ')}` },
    { ok: !!brand.trim(), text: brand.trim() ? 'Brend yozilgan' : 'Brendni yozing' },
    { ok: description.trim().length >= 300, text: description.trim().length >= 300 ? 'Tavsif batafsil' : `Tavsifni kengaytiring (${description.trim().length}/300 belgi)` },
    { ok: filled >= 5, text: filled >= 5 ? `${filled} ta xususiyat` : `Kamida 5 ta xususiyat yozing (hozir ${filled})` },
    { ok: !!state.warranty, text: state.warranty ? `Kafolat: ${state.warranty} oy` : "Kafolat bo'lsa — ko'rsating" },
  ];
  const weights = [40, 15, 20, 15, 10];
  const percent = checks.reduce((s, c, i) => s + (c.ok ? weights[i] : 0), 0);
  return { percent, checks };
}

