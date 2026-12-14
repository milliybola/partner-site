import apiClient from '../../../core/api/client';

export type ProductUnit = 'PIECE' | 'KG';

/** Variant (opsiya): masalan "Sous: Achchiq (+0)", "O'lcham: Katta (+8 000)". */
export interface OptionInput {
  uuid?: string;
  name: string;
  price_delta: number;
  is_available: boolean;
  order?: number;
}

/** Mijoz tanlaydigan guruh: kamida `min_select`, ko'pi bilan `max_select` ta variant (min 0 — ixtiyoriy). */
export interface OptionGroupInput {
  uuid?: string;
  name: string;
  min_select: number;
  max_select: number;
  is_active: boolean;
  order?: number;
  options: OptionInput[];
}

/** Qadoq (quti, blok, xalta): `multiplier` dona (yoki kg) ichida, `price` — 1 qadoq narxi. */
export interface ProductPackaging {
  uuid?: string;
  name: string;
  multiplier: number;
  price: number;
  barcode?: string;
}

/** Filial bo'yicha qoldiq (asosiy birlikda: dona yoki kg). */
export interface FilialStock {
  filial: string;
  filial_name: string;
  quantity: number;
}

/** MilliyMarket: kategoriya xususiyatlari shablonidagi maydon */
export type AttributeKind = 'TEXT' | 'NUMBER' | 'BOOL' | 'CHOICE';
export interface AttributeTemplate {
  uuid: string;
  name: string;
  group: string;
  kind: AttributeKind;
  unit: string;
  choices: string[];
  required: boolean;
}

/** Tovar xususiyati: `attribute` — shablon maydoni uuid'si (null — sotuvchining o'z qatori) */
export interface ProductAttribute {
  attribute: string | null;
  name: string;
  value: string;
}

/** MilliyMarket varianti (rang, o'lcham): har biri alohida tovar — o'z narxi, qoldig'i, artikuli */
export interface ProductVariant {
  uuid?: string;
  is_main?: boolean;
  values: Record<string, string>;
  price: number;
  sale_price: number | null;
  stock: number;
  sku: string;
  barcode: string;
  image?: string | null;
}

export interface VariantsData {
  axes: string[];
  title: string;
  variants: ProductVariant[];
}

export interface CatalogProduct {
  uuid?: string;
  id?: number | string;
  name: string;
  description: string;
  price: number;
  category: number | string;
  is_available: boolean;
  is_active: boolean;
  image_url?: string | null;
  /** Shops: present only if backend sends a stock field (not confirmed — see API_GAPS.md). */
  stock?: number | null;
  /** Do'kon (supermarket): sotuv birligi, qadam, identifikatorlar, qadoqlar. */
  unit?: ProductUnit;
  step?: number;
  min_quantity?: number;
  barcode?: string;
  sku?: string;
  brand?: string;
  packagings?: ProductPackaging[];
  /** Variantlar (sous, o'lcham, qo'shimcha) — backend `option_groups` */
  option_groups?: OptionGroupInput[];
  /** MilliyMarket: xususiyatlar, kafolat (oy), qaytarilmaydigan tovar */
  attributes?: ProductAttribute[];
  warranty_months?: number | null;
  warranty_note?: string;
  non_returnable?: boolean;
  /** MilliyMarket variantlari: guruh = asosiy tovar uuid'i; ro'yxatda faqat asosiy ko'rinadi */
  variant_group?: string | null;
  variant_title?: string;
  variant_axes?: string[];
  /** Asosiy tovar kartasi uchun: nechta variant va ularning jami qoldig'i */
  variant_count?: number;
  /** SINGLE — oddiy; SET — kombo */
  kind?: 'SINGLE' | 'SET';
  /** Sets/promos contract (D:\Milliy\API_CONTRACT_SETS_PROMOS.md) — only shown when the backend sends it. */
  promotion?: { uuid?: string; type?: string; buy_quantity?: number; get_quantity?: number; label?: string } | null;
  /** O'lcham bo'yicha aksiya ham (`promotion` da yo'q — eski ilovalar uchun yashirilgan) */
  promotion_v2?: { uuid?: string; type?: string; buy_quantity?: number; get_quantity?: number; label?: string; options?: string[] } | null;
}

export interface CatalogCategory {
  id: number | string;
  uuid: string;
  baseCategoryUuid?: string;
  name: string;
  is_active: boolean;
  /** Oshxonada tayyorlanadi: oshxona chekiga chiqadi, oshxonaga ketgach kassir kamaytira olmaydi (ichimliklar — false) */
  is_kitchen: boolean;
  products: CatalogProduct[];
}

export interface BaseCategory {
  uuid: string;
  name: string;
  logo: string | null;
  description: string;
}

const pickStock = (p: any): number | null => {
  const v = p.stock ?? p.stock_quantity ?? p.quantity_in_stock;
  return v === undefined || v === null || v === '' ? null : Number(v);
};

const mapProduct = (p: any): CatalogProduct => ({
  id: p.id,
  uuid: p.uuid,
  category: p.category,
  name: p.name,
  description: p.description || '',
  price: parseFloat(p.price || '0'),
  is_available: !!p.is_available,
  is_active: !!p.is_active,
  image_url: p.images?.find((img: any) => img.is_main)?.image || p.images?.[0]?.image || p.image_url || null,
  stock: pickStock(p),
  unit: p.unit === 'KG' ? 'KG' : 'PIECE',
  step: p.step !== undefined ? Number(p.step) : undefined,
  min_quantity: p.min_quantity !== undefined ? Number(p.min_quantity) : undefined,
  barcode: p.barcode || '',
  sku: p.sku || '',
  brand: p.brand || '',
  packagings: Array.isArray(p.packagings)
    ? p.packagings.map((k: { uuid?: string; name: string; multiplier: unknown; price?: string; barcode?: string }) => ({
        uuid: k.uuid,
        name: k.name,
        multiplier: Number(k.multiplier),
        price: Math.round(parseFloat(k.price || '0')),
        barcode: k.barcode || '',
      }))
    : [],
  promotion: p.promotion && typeof p.promotion === 'object' ? p.promotion : null,
  promotion_v2: p.promotion_v2 && typeof p.promotion_v2 === 'object' ? p.promotion_v2 : null,
  kind: p.kind === 'SET' ? 'SET' : 'SINGLE',
  attributes: Array.isArray(p.attributes)
    ? p.attributes.map((a: any) => ({ attribute: a.attribute || null, name: String(a.name || ''), value: String(a.value || '') }))
    : [],
  warranty_months: p.warranty_months == null ? null : Number(p.warranty_months),
  warranty_note: p.warranty_note || '',
  non_returnable: !!p.non_returnable,
  variant_group: p.variant_group || null,
  variant_title: p.variant_title || '',
  variant_axes: Array.isArray(p.variant_axes) ? p.variant_axes.map(String) : [],
  option_groups: Array.isArray(p.option_groups)
    ? p.option_groups.map((g: any, gi: number) => ({
        uuid: g.uuid,
        name: g.name,
        min_select: Number(g.min_select ?? 0),
        max_select: Number(g.max_select ?? 1),
        is_active: g.is_active !== false,
        order: g.order ?? gi,
        options: (Array.isArray(g.options) ? g.options : []).map((o: any, oi: number) => ({
          uuid: o.uuid,
          name: o.name,
          price_delta: Math.round(parseFloat(o.price_delta || '0')),
          is_available: o.is_available !== false,
          order: o.order ?? oi,
        })),
      }))
    : [],
});

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

/** Variantlar ro'yxatda bitta tovar: asosiysi qoladi (sarlavha bilan), qoldiq — jami */
const collapseVariants = (products: CatalogProduct[]): CatalogProduct[] => {
  const groups = new Map<string, CatalogProduct[]>();
  for (const p of products) if (p.variant_group) groups.set(p.variant_group, [...(groups.get(p.variant_group) || []), p]);
  return products
    .filter((p) => !p.variant_group || p.variant_group === p.uuid)
    .map((p) => {
      const members = p.variant_group ? groups.get(p.variant_group) || [p] : null;
      if (!members) return p;
      const stocks = members.map((m) => m.stock).filter((s): s is number => s !== null && s !== undefined);
      return {
        ...p,
        name: p.variant_title || p.name,
        variant_count: members.length,
        stock: stocks.length ? stocks.reduce((a, b) => a + b, 0) : p.stock,
      };
    });
};

const toVariant = (v: any): ProductVariant => ({
  uuid: v.uuid,
  is_main: !!v.is_main,
  values: v.values && typeof v.values === 'object' ? v.values : {},
  price: Math.round(parseFloat(v.price || '0')),
  sale_price: v.sale_price == null ? null : Math.round(parseFloat(v.sale_price)),
  stock: Number(v.stock || 0),
  sku: v.sku || '',
  barcode: v.barcode || '',
  image: v.image || null,
});

export const catalogApi = {
  getCategories: async (partnerUuid: string): Promise<CatalogCategory[]> => {
    // manage=1 — hamkorning o'z katalogi: barcha filiallarda o'chirilgan taomlar ham ko'rinadi
    const res = await apiClient.get('partner/category/', { params: { partner: partnerUuid, manage: '1' } });
    const raw = res.data?.data?.categories || res.data?.categories || res.data?.data || res.data || [];
    return Array.isArray(raw)
      ? raw.map((c: any) => ({
          id: c.id,
          uuid: c.uuid,
          baseCategoryUuid: c.category_details?.uuid || '',
          name: c.category_details?.name || c.name || "Nomi yo'q",
          is_active: !!c.is_active,
          is_kitchen: c.is_kitchen !== false,
          products: Array.isArray(c.products) ? collapseVariants(c.products.map(mapProduct)) : [],
        }))
      : [];
  },

  getBaseCategories: async (partnerType: string): Promise<BaseCategory[]> => {
    const res = await apiClient.get('base-categories/', { params: partnerType ? { partner_type: partnerType } : undefined });
    const raw = res.data?.data?.categories || res.data?.categories || res.data?.data || res.data?.results || res.data || [];
    return Array.isArray(raw)
      ? raw.map((e: any) => ({ uuid: e.uuid, name: e.name, logo: e.logo || e.image_url || null, description: e.description || '' }))
      : [];
  },

  setCategoryActive: async (uuid: string, isActive: boolean) => {
    await apiClient.post('partner/category/', { categories: [{ uuid, is_active: isActive }] });
  },

  /** «Oshxonada tayyorlanadi» belgisi (ega/menejer) */
  setCategoryKitchen: async (uuid: string, isKitchen: boolean) => {
    await apiClient.post('partner/category-kitchen/', { uuid, is_kitchen: isKitchen });
  },

  /** Menyudagi turkumlar tartibi (hamkor turkumi uuid'lari, birinchisi — birinchi). */
  reorderCategories: async (uuids: string[]) => {
    await apiClient.post('partner/category/reorder/', { order: uuids });
  },

  /** Yaratilgan mahsulot uuid'sini qaytaradi (qadoq va qoldiqni keyin shu bilan saqlash uchun). */
  createProduct: async (data: FormData): Promise<string | undefined> => {
    const res = await apiClient.post('products/', data, multipart);
    return res.data?.data?.uuid || res.data?.uuid;
  },

  updateProduct: async (uuid: string, data: FormData) => {
    await apiClient.put(`products/${uuid}/`, data, multipart);
  },

  /**
   * The old code sent a partial body with PUT. That works only if the backend
   * treats PUT as partial; fall back to PATCH if it rejects with 400/405.
   */
  setAvailability: async (uuid: string, isAvailable: boolean) => {
    try {
      await apiClient.put(`products/${uuid}/`, { is_available: isAvailable });
    } catch (err: any) {
      const s = err?.response?.status;
      if (s === 400 || s === 405) {
        await apiClient.patch(`products/${uuid}/`, { is_available: isAvailable });
      } else {
        throw err;
      }
    }
  },

  /** Filiallar bo'yicha qoldiq (asosiy birlikda). */
  getStock: async (uuid: string): Promise<FilialStock[]> => {
    const res = await apiClient.get(`products/${uuid}/stock/`);
    const rows = res.data?.data?.stocks || [];
    return rows.map((r: { filial: string; filial_name: string; quantity: unknown }) => ({
      filial: r.filial,
      filial_name: r.filial_name,
      quantity: Number(r.quantity),
    }));
  },

  /**
   * Filial menyusi: taom uuid → shu filialda sotuvdami. `filial` berilmasa — xodimning o'z filiali (backend aniqlaydi).
   * Barcha sahifalar yig'iladi (bitta filialda 200 tadan ortiq taom bo'lishi mumkin).
   */
  getFilialAvailability: async (filial?: string): Promise<{ filial: { uuid: string; name: string }; map: Map<string, boolean> }> => {
    const map = new Map<string, boolean>();
    let page = 1;
    let filialInfo = { uuid: filial || '', name: '' };
    for (;;) {
      const res = await apiClient.get('partner/inventory/', { params: { ...(filial ? { filial } : {}), page, page_size: 200, ordering: 'name' } });
      const d = res.data?.data;
      filialInfo = d?.filial || filialInfo;
      for (const r of d?.results || []) map.set(r.uuid, !!r.is_available);
      if (!d || map.size >= Number(d.count || 0) || !(d.results || []).length) break;
      page += 1;
    }
    return { filial: filialInfo, map };
  },

  setFilialAvailability: async (productUuid: string, isAvailable: boolean, filial?: string) => {
    await apiClient.patch(`partner/inventory/${productUuid}/`, { ...(filial ? { filial } : {}), is_available: isAvailable });
  },

  saveStock: async (uuid: string, stocks: Array<{ filial: string; quantity: number }>) => {
    await apiClient.put(`products/${uuid}/stock/`, { stocks });
  },

  /** Qadoqlarni to'liq almashtiradi (uuid berilganlar yangilanadi, ro'yxatda yo'qlari o'chadi). */
  /** Variant guruhlarini to'liq almashtiradi (uuid berilganlar yangilanadi, ro'yxatda yo'qlari o'chadi). */
  saveOptionGroups: async (uuid: string, optionGroups: OptionGroupInput[]) => {
    await apiClient.put(`products/${uuid}/option-groups/`, { option_groups: optionGroups });
  },

  savePackagings: async (uuid: string, packagings: ProductPackaging[]) => {
    await apiClient.put(`products/${uuid}/packagings/`, { packagings });
  },

  /** MilliyMarket: kategoriya xususiyatlari shabloni (ota kategoriyaniki ham) */
  getAttributeTemplate: async (baseCategoryUuid: string): Promise<AttributeTemplate[]> => {
    const res = await apiClient.get(`base-categories/${baseCategoryUuid}/attributes/`);
    const raw = res.data?.data?.attributes || [];
    return Array.isArray(raw)
      ? raw.map((a: any) => ({
          uuid: a.uuid,
          name: a.name,
          group: a.group || '',
          kind: (['TEXT', 'NUMBER', 'BOOL', 'CHOICE'].includes(a.kind) ? a.kind : 'TEXT') as AttributeKind,
          unit: a.unit || '',
          choices: Array.isArray(a.choices) ? a.choices.map(String) : [],
          required: !!a.required,
        }))
      : [];
  },

  /** MilliyMarket: xususiyatlarni to'liq almashtiradi (bo'sh qiymatlar saqlanmaydi) */
  saveAttributes: async (uuid: string, attributes: ProductAttribute[]) => {
    await apiClient.put(`products/${uuid}/attributes/`, { attributes });
  },

  /** Do'kon yo'nalishi (MARKET — MilliyMarket sotuvchisi) va qaytarish qoidasi */
  getShopInfo: async (): Promise<{ shop_kind: string; return_days: number | null; return_note: string }> => {
    const res = await apiClient.get('partner/me/');
    const d = res.data?.data || res.data || {};
    return { shop_kind: d.shop_kind || 'GROCERY', return_days: d.return_days ?? null, return_note: d.return_note || '' };
  },

  /** MilliyMarket variantlari (o'qlar va har bir variant) */
  getVariants: async (uuid: string): Promise<VariantsData> => {
    const res = await apiClient.get(`products/${uuid}/variants/`);
    const d = res.data?.data || {};
    return { axes: Array.isArray(d.axes) ? d.axes : [], title: d.title || '', variants: (d.variants || []).map(toVariant) };
  },

  /** Variantlarni to'liq almashtiradi (axes=[] — variantlar olib tashlanadi). Saqlangan holatni qaytaradi. */
  saveVariants: async (uuid: string, axes: string[], variants: ProductVariant[]): Promise<VariantsData> => {
    const res = await apiClient.put(`products/${uuid}/variants/`, { axes, variants });
    const d = res.data?.data || {};
    return { axes: d.axes || [], title: d.title || '', variants: (d.variants || []).map(toVariant) };
  },

  /** Tovar rasmini almashtiradi (variant rasmi — rang bo'yicha) */
  setProductImage: async (uuid: string, file: File) => {
    const data = new FormData();
    data.append('uploaded_images', file);
    await apiClient.patch(`products/${uuid}/`, data, multipart);
  },

  deleteProduct: async (uuid: string) => {
    await apiClient.delete(`products/${uuid}/`);
  },
};
