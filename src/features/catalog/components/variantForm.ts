import type { ProductVariant, VariantsData } from '../services/catalogApi';

/** MilliyMarket variantlari: ko'pi bilan 2 ta o'q (masalan Rang va Xotira) */
export const MAX_AXES = 2;
export const MAX_VARIANTS = 50;

export interface AxisRow {
  name: string;
  values: string[];
}

export interface VariantRow {
  uuid?: string;
  isMain?: boolean;
  /** false — bu juftlik sotilmaydi (masalan bunday model yo'q) */
  enabled: boolean;
  price: string;
  sale: string;
  stock: string;
  sku: string;
  barcode: string;
  image?: string | null;
}

export interface VariantState {
  axes: AxisRow[];
  /** kalit — qiymatlar «\u0001» bilan ulangan (o'qlar tartibida) */
  rows: Record<string, VariantRow>;
  /** Rasmlar 1-o'q qiymati bo'yicha (odatda rang): yangi tanlangan fayl */
  images: Record<string, File>;
  /** Avval variantlar bor edi — hammasi olib tashlansa serverga axes=[] yuboriladi */
  hadVariants: boolean;
}

export const emptyVariants = (): VariantState => ({
  axes: [],
  rows: {},
  images: {},
  hadVariants: false,
});

const SEP = '\u0001';
export const rowKey = (values: string[]) => values.map((v) => v.trim().toLowerCase()).join(SEP);

/** Faol o'qlar: nomi va kamida bitta qiymati bor */
export const activeAxes = (s: VariantState) => s.axes.filter((a) => a.name.trim() && a.values.length > 0);

export const hasVariants = (s: VariantState) => activeAxes(s).length > 0;

/** Barcha juftliklar (o'qlar tartibida): [["Ko'k","8/128"], ["Ko'k","8/256"], ...] */
export const combos = (s: VariantState): string[][] =>
  activeAxes(s).reduce<string[][]>((acc, a) => acc.flatMap((c) => a.values.map((v) => [...c, v])), [[]]);

export const emptyRow = (): VariantRow => ({
  enabled: true,
  price: '',
  sale: '',
  stock: '0',
  sku: '',
  barcode: '',
});

export const variantsFromApi = (d: VariantsData): VariantState => {
  if (!d.axes.length) return emptyVariants();
  const axes: AxisRow[] = d.axes.map((name) => ({ name, values: [] }));
  const rows: Record<string, VariantRow> = {};
  for (const v of d.variants) {
    const values = d.axes.map((a) => String(v.values[a] || ''));
    values.forEach((val, i) => {
      if (val && !axes[i].values.some((x) => x.toLowerCase() === val.toLowerCase())) axes[i].values.push(val);
    });
    rows[rowKey(values)] = {
      uuid: v.uuid,
      isMain: v.is_main,
      enabled: true,
      price: v.price ? String(v.price) : '',
      sale: v.sale_price ? String(v.sale_price) : '',
      stock: String(v.stock),
      sku: v.sku,
      barcode: v.barcode,
      image: v.image,
    };
  }
  // Ro'yxatda yo'q juftliklar (sotuvchi avval o'chirib qo'ygan) — o'chiq holda ko'rinadi
  const state: VariantState = { axes, rows, images: {}, hadVariants: true };
  for (const c of combos(state)) if (!rows[rowKey(c)]) rows[rowKey(c)] = { ...emptyRow(), enabled: false };
  return state;
};

export const rowOf = (s: VariantState, values: string[]): VariantRow => s.rows[rowKey(values)] || emptyRow();

/** Yoqilgan juftliklar (asosiy birinchi) */
export const enabledCombos = (s: VariantState): string[][] => {
  const list = combos(s).filter((c) => rowOf(s, c).enabled);
  const main = list.findIndex((c) => rowOf(s, c).isMain);
  return main > 0 ? [list[main], ...list.slice(0, main), ...list.slice(main + 1)] : list;
};

export const validateVariants = (s: VariantState): string | null => {
  const axes = activeAxes(s);
  if (!axes.length) return null;
  const names = new Set<string>();
  for (const a of s.axes) {
    if (a.values.length && !a.name.trim()) return 'Tanlash turining nomini yozing (masalan Rang)';
    const k = a.name.trim().toLowerCase();
    if (k && names.has(k)) return `«${a.name}» ikki marta yozilgan`;
    names.add(k);
  }
  const list = enabledCombos(s);
  if (!list.length) return 'Kamida bitta variantni yoqing';
  if (list.length > MAX_VARIANTS) return `Ko'pi bilan ${MAX_VARIANTS} ta variant`;
  for (const c of list) {
    const r = rowOf(s, c);
    const label = c.join(' · ');
    if (!(Number(r.price) > 0)) return `«${label}»: narxini kiriting`;
    if (r.sale && !(Number(r.sale) > 0 && Number(r.sale) < Number(r.price)))
      return `«${label}»: chegirmali narx asl narxdan kichik bo'lsin`;
    const q = Number(r.stock);
    if (r.stock === '' || !Number.isInteger(q) || q < 0) return `«${label}»: qoldiq 0 yoki undan katta butun son`;
  }
  return null;
};

/** Serverga: { axes, variants } — asosiy tovar birinchi qator */
export const variantsPayload = (s: VariantState, mainUuid?: string): { axes: string[]; variants: ProductVariant[] } => {
  const axes = activeAxes(s).map((a) => a.name.trim());
  if (!axes.length) return { axes: [], variants: [] };
  const list = enabledCombos(s);
  const hasMain = list.some((c) => rowOf(s, c).isMain);
  return {
    axes,
    variants: list.map((c, i) => {
      const r = rowOf(s, c);
      return {
        uuid: r.uuid || (!hasMain && i === 0 ? mainUuid : undefined),
        values: Object.fromEntries(axes.map((a, j) => [a, c[j].trim()])),
        price: Math.round(Number(r.price)),
        sale_price: r.sale ? Math.round(Number(r.sale)) : null,
        stock: Number(r.stock || 0),
        sku: r.sku.trim(),
        barcode: r.barcode.trim(),
      };
    }),
  };
};

/** Birinchi o'q qiymati bo'yicha mavjud rasm (shu rangdagi birinchi variantniki) */
export const imageFor = (s: VariantState, firstValue: string): string | null => {
  for (const c of combos(s)) {
    if (c[0].toLowerCase() !== firstValue.toLowerCase()) continue;
    const img = rowOf(s, c).image;
    if (img) return img;
  }
  return null;
};
