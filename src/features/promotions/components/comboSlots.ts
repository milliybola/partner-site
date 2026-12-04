import type { CatalogProduct, RawSetGroup, SetGroupPayload } from '../services/promotionsApi';

/**
 * Kombo uyalari (Bellissimo uslubi): har bir uya — mijoz bittasini tanlaydigan menyu mahsulotlari ro'yxati.
 * Backendda uya = setning variant guruhi (min 1 / max 1), variant = bog'langan menyu mahsuloti (+ o'lcham).
 */

export interface SlotChoice {
  extra: string; // qo'shimcha narx (so'm, matn ko'rinishida — input uchun)
  isDefault: boolean;
  optionUuid?: string; // serverdagi variant uuid'i (tahrirlashda saqlanadi)
}

export interface ComboSlot {
  key: string;
  uuid?: string;
  name: string;
  category: string; // '' — barcha turkumlar
  size: string; // o'lcham varianti nomi ('' — o'lchamsiz)
  choices: Record<string, SlotChoice>; // productUuid → tanlov
  open: boolean;
}

let seq = 0;
export const newKey = () => `slot-${Date.now()}-${seq++}`;

/** Mahsulotning majburiy (o'lcham) guruhi — kombo uyasida o'lcham shu guruhdan tanlanadi */
export const sizeGroup = (p: CatalogProduct) => p.option_groups?.find((g) => g.required);
export const sizeOf = (p: CatalogProduct, size: string) =>
  size ? sizeGroup(p)?.options.find((o) => o.name === size) : undefined;

/** Menyu narxi tanlangan o'lchamda */
export const menuPrice = (p: CatalogProduct | undefined, size: string) =>
  p ? p.price + (sizeOf(p, size)?.price_delta || 0) : 0;

const num = (v: string) => parseInt(String(v).replace(/[^\d]/g, ''), 10) || 0;

export const emptySlot = (name: string, category = '', size = ''): ComboSlot => ({
  key: newKey(), name, category, size, choices: {}, open: true,
});

/** Serverdagi guruhlarni uyalarga (bog'langan variantlari bor) va oddiy guruhlarga ajratadi */
export const splitGroups = (groups: RawSetGroup[] | undefined, products: CatalogProduct[]) => {
  const byUuid = new Map(products.map((p) => [p.uuid, p]));
  const slots: ComboSlot[] = [];
  const plain: RawSetGroup[] = [];
  (groups || []).forEach((g) => {
    const opts = g.options || [];
    if (opts.length === 0 || !opts.every((o) => !!o.product)) {
      plain.push(g);
      return;
    }
    const first = byUuid.get(opts[0].product as string);
    const sizeName =
      (first && opts[0].product_option && sizeGroup(first)?.options.find((o) => o.uuid === opts[0].product_option)?.name) || '';
    const choices: Record<string, SlotChoice> = {};
    opts.forEach((o) => {
      // Menyudan o'chirilgan mahsulot uyadan tushib qoladi (saqlashda server uni topa olmaydi)
      if (!byUuid.has(o.product as string)) return;
      choices[o.product as string] = {
        extra: String(Math.round(Number(o.price_delta ?? 0)) || ''),
        isDefault: !!o.is_default,
        optionUuid: o.uuid,
      };
    });
    slots.push({
      key: newKey(), uuid: g.uuid, name: g.name || '', category: first?.categoryName || '', size: sizeName,
      choices, open: false,
    });
  });
  if (slots.length > 0 && !slots.some((s) => s.open)) slots[0].open = true;
  return { slots, plain };
};

/** Uyalar + o'zgartirilmagan oddiy guruhlar → PUT shakli */
export const groupsPayload = (slots: ComboSlot[], plain: RawSetGroup[], products: CatalogProduct[]): SetGroupPayload[] => {
  const byUuid = new Map(products.map((p) => [p.uuid, p]));
  const out: SetGroupPayload[] = slots.map((s, gi) => ({
    uuid: s.uuid,
    name: s.name.trim(),
    min_select: 1,
    max_select: 1,
    order: gi,
    is_active: true,
    options: Object.entries(s.choices).map(([product, c], oi) => {
      const p = byUuid.get(product);
      return {
        uuid: c.optionUuid,
        name: '',
        price_delta: num(c.extra),
        is_available: true,
        order: oi,
        product,
        product_option: (p && sizeOf(p, s.size)?.uuid) || null,
        is_default: c.isDefault,
      };
    }),
  }));
  plain.forEach((g, i) =>
    out.push({
      uuid: g.uuid,
      name: g.name || '',
      min_select: Number(g.min_select ?? 0) || 0,
      max_select: Number(g.max_select ?? 1) || 1,
      order: slots.length + i,
      is_active: g.is_active !== false,
      options: (g.options || []).map((o, oi) => ({
        uuid: o.uuid, name: o.name || '', price_delta: Number(o.price_delta ?? 0) || 0,
        is_available: o.is_available !== false, order: o.order ?? oi,
      })),
    }),
  );
  return out;
};

/** Hisob: standart tanlovlar menyu narxi, eng arzon va eng qimmat qo'shimcha */
export const slotsTotals = (slots: ComboSlot[], products: CatalogProduct[]) => {
  const byUuid = new Map(products.map((p) => [p.uuid, p]));
  let defaults = 0;
  let minExtra = 0;
  let maxExtra = 0;
  let missingDefault = 0;
  slots.forEach((s) => {
    const entries = Object.entries(s.choices);
    if (entries.length === 0) return;
    const extras = entries.map(([, c]) => num(c.extra));
    minExtra += Math.min(...extras);
    maxExtra += Math.max(...extras);
    const def = entries.find(([, c]) => c.isDefault);
    if (def) defaults += menuPrice(byUuid.get(def[0]), s.size);
    else missingDefault += 1;
  });
  return { defaults, minExtra, maxExtra, missingDefault };
};

/** «1-pitsa» → «4-pitsa» (eng katta raqamdan keyingisi); raqamsiz nom — «(nusxa)» */
export const copyName = (name: string, all: ComboSlot[]) => {
  const m = name.match(/^(\d+)(.*)$/);
  if (!m) return `${name} (nusxa)`;
  const max = Math.max(...all.map((s) => parseInt(s.name, 10) || 0));
  return `${max + 1}${m[2]}`;
};
