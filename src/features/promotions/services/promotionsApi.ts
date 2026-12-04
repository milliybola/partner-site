import apiClient from '../../../core/api/client';

/**
 * Sets (combos) & BUY_X_GET_Y promotions.
 * Contract: D:\Milliy\API_CONTRACT_SETS_PROMOS.md (shared across all MilliyGo frontends).
 * Backend does NOT have these endpoints yet — every field is read as optional
 * and callers must handle 404/405 (see isMissingEndpoint).
 */

export const PROMO_ENDPOINTS = {
  MY_SETS: 'partner/my/sets/',
  MY_SET: (uuid: string) => `partner/my/sets/${uuid}/`,
  MY_PROMOS: 'partner/my/promotions/',
  MY_PROMO: (uuid: string) => `partner/my/promotions/${uuid}/`,
};

export interface SetItem {
  product?: string; // product uuid
  name?: string;
  image?: string | null;
  quantity?: number;
}

/** Server javobidagi variant (kombo maydonlari bilan) */
export interface RawSetOption {
  uuid?: string;
  name?: string;
  price_delta?: string | number;
  is_available?: boolean;
  order?: number;
  /** Kombo: bog'langan menyu mahsuloti, uning o'lchami, rasm, standart tanlov */
  product?: string | null;
  product_option?: string | null;
  image?: string | null;
  is_default?: boolean;
}

export interface RawSetGroup {
  uuid?: string;
  name?: string;
  min_select?: number | string;
  max_select?: number | string;
  order?: number;
  is_active?: boolean;
  options?: RawSetOption[];
}

/** PUT shakli (backend OptionGroupInputSerializer) */
export interface SetGroupPayload {
  uuid?: string;
  name: string;
  min_select: number;
  max_select: number;
  order: number;
  is_active: boolean;
  options: {
    uuid?: string;
    name?: string;
    price_delta: number;
    is_available: boolean;
    order: number;
    product?: string | null;
    product_option?: string | null;
    is_default?: boolean;
  }[];
}

export interface ComboSet {
  uuid?: string;
  /** Kombo uyalari va oddiy variant guruhlari (eski backendda bo'lmasligi mumkin) */
  option_groups?: RawSetGroup[];
  partner?: string;
  name?: string;
  description?: string;
  image?: string | null;
  price?: number;
  old_price?: number | null;
  items?: SetItem[];
  is_active?: boolean;
  /** Bitta buyurtmada ko'pi bilan nechta (aksiya seti: 1); null — cheklovsiz */
  max_per_order?: number | null;
  start_date?: string | null; // dd-MM-yyyy
  end_date?: string | null;
}

export interface Promotion {
  uuid?: string;
  partner?: string;
  type?: 'BUY_X_GET_Y' | string;
  buy_quantity?: number;
  get_quantity?: number;
  products?: string[];
  /** O'lcham bo'yicha: aksiya amal qiladigan variant uuid'lari. Mahsulotning varianti yo'q — barcha variantlariga */
  options?: string[];
  same_product?: boolean;
  is_active?: boolean;
  start_date?: string | null;
  end_date?: string | null;
}

export interface SetPayload {
  name: string;
  description?: string;
  price: number;
  items: { product: string; quantity: number }[];
  /** Berilsa — setning barcha variant guruhlari shu ro'yxat bilan almashtiriladi */
  option_groups?: SetGroupPayload[];
  is_active: boolean;
  /** '' — cheklovni olib tashlash (multipartda null yuborilmaydi) */
  max_per_order?: number | '';
  start_date?: string | null;
  end_date?: string | null;
}

export interface PromotionPayload {
  type: 'BUY_X_GET_Y';
  buy_quantity: number;
  get_quantity: number;
  products: string[];
  /** Yuborilmasa — serverdagi o'lcham tanlovi o'zgarmaydi */
  options?: string[];
  same_product: boolean;
  is_active: boolean;
  start_date?: string | null;
  end_date?: string | null;
}

const extractList = <T,>(data: any): T[] => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.results)) return data.data.results;
  // Backend javobi: {success, data: {sets: [...]}} / {success, data: {promotions: [...]}}
  if (Array.isArray(data?.data?.sets)) return data.data.sets;
  if (Array.isArray(data?.data?.promotions)) return data.data.promotions;
  return [];
};
const extractOne = <T,>(data: any): T => (data?.data && !Array.isArray(data.data) ? data.data : data);

/** Shared free-item rule: group = buy + get; free = floor(qty / group) * get. */
export const calcBuyXGetY = (qty: number, buy: number, get: number) => {
  const group = Math.max(1, (buy || 0) + (get || 0));
  const free = Math.floor(Math.max(0, qty) / group) * Math.max(0, get || 0);
  return { free, pay: Math.max(0, qty) - free };
};

export const promoLabel = (p: Pick<Promotion, 'buy_quantity' | 'get_quantity'>) => `${p.buy_quantity ?? '?'}+${p.get_quantity ?? '?'}`;

/** Builds multipart body when an image file is attached; items are JSON-encoded. */
const toSetBody = (payload: Partial<SetPayload>, image?: File | null) => {
  if (!image) return { body: payload, headers: undefined };
  const fd = new FormData();
  Object.entries(payload).forEach(([k, v]) => {
    if (v === undefined) return;
    // Sanani tozalash: multipartda null yuborib bo'lmaydi — bo'sh satr (server null deb oladi)
    if (v === null) {
      if (k === 'start_date' || k === 'end_date') fd.append(k, '');
      return;
    }
    if (k === 'items' || k === 'option_groups') fd.append(k, JSON.stringify(v));
    else fd.append(k, typeof v === 'boolean' ? (v ? 'true' : 'false') : String(v));
  });
  fd.append('image', image);
  return { body: fd, headers: { 'Content-Type': 'multipart/form-data' } };
};

export const promotionsApi = {
  // ---- Sets
  getMySets: async (): Promise<ComboSet[]> => {
    const res = await apiClient.get(PROMO_ENDPOINTS.MY_SETS);
    return extractList<ComboSet>(res.data);
  },
  createSet: async (payload: SetPayload, image?: File | null): Promise<ComboSet> => {
    const { body, headers } = toSetBody(payload, image);
    const res = await apiClient.post(PROMO_ENDPOINTS.MY_SETS, body, headers ? { headers } : undefined);
    return extractOne<ComboSet>(res.data);
  },
  updateSet: async (uuid: string, payload: Partial<SetPayload>, image?: File | null): Promise<ComboSet> => {
    const { body, headers } = toSetBody(payload, image);
    const res = await apiClient.patch(PROMO_ENDPOINTS.MY_SET(uuid), body, headers ? { headers } : undefined);
    return extractOne<ComboSet>(res.data);
  },
  deleteSet: async (uuid: string): Promise<void> => {
    await apiClient.delete(PROMO_ENDPOINTS.MY_SET(uuid));
  },

  // ---- Promotions
  getMyPromotions: async (): Promise<Promotion[]> => {
    const res = await apiClient.get(PROMO_ENDPOINTS.MY_PROMOS);
    return extractList<Promotion>(res.data);
  },
  createPromotion: async (payload: PromotionPayload): Promise<Promotion> => {
    const res = await apiClient.post(PROMO_ENDPOINTS.MY_PROMOS, payload);
    return extractOne<Promotion>(res.data);
  },
  updatePromotion: async (uuid: string, payload: Partial<PromotionPayload>): Promise<Promotion> => {
    const res = await apiClient.patch(PROMO_ENDPOINTS.MY_PROMO(uuid), payload);
    return extractOne<Promotion>(res.data);
  },
  deletePromotion: async (uuid: string): Promise<void> => {
    await apiClient.delete(PROMO_ENDPOINTS.MY_PROMO(uuid));
  },
};

/* ------------------------------------------------ Catalog (read-only) */
export interface CatalogProduct {
  uuid: string;
  name: string;
  price: number;
  image: string | null;
  categoryName: string;
  is_available: boolean;
  /** SINGLE — oddiy mahsulot; SET — kombo (setga setni qo'shib bo'lmaydi) */
  kind: 'SINGLE' | 'SET';
  /** Variantlar (pitsa o'lchami va h.k.) — aksiya oynasida daraxt ko'rinishida ko'rsatish uchun */
  option_groups?: { name: string; required: boolean; options: { uuid: string; name: string; price_delta: number; is_available: boolean }[] }[];
}

/** Server javobidagi variant guruhi (faqat aksiya oynasida ko'rsatish uchun kerakli maydonlar) */
interface RawOptionGroup {
  name?: string;
  min_select?: number | string;
  is_active?: boolean;
  options?: { uuid?: string; name?: string; price_delta?: string | number; is_available?: boolean }[];
}

/** Same call CatalogPage uses: categories come with their products embedded. */
export const loadCatalogProducts = async (partnerUuid: string): Promise<CatalogProduct[]> => {
  const res = await apiClient.get(`partner/category/?partner=${partnerUuid}`);
  const raw = res.data?.data?.categories || res.data?.categories || res.data?.data || res.data || [];
  if (!Array.isArray(raw)) return [];
  const out: CatalogProduct[] = [];
  raw.forEach((c: any) => {
    const categoryName = c.category_details?.name || c.name || '';
    (Array.isArray(c.products) ? c.products : []).forEach((p: any) => {
      if (!p?.uuid) return;
      out.push({
        uuid: p.uuid,
        name: p.name || "Nomi yo'q",
        price: parseFloat(p.price || '0') || 0,
        image: p.images?.find((img: any) => img.is_main)?.image || p.images?.[0]?.image || p.image_url || null,
        categoryName,
        is_available: p.is_available !== false,
        kind: p.kind === 'SET' ? 'SET' : 'SINGLE',
        option_groups: ((Array.isArray(p.option_groups) ? p.option_groups : []) as RawOptionGroup[])
          .filter((g) => g?.is_active !== false && Array.isArray(g.options) && g.options.length > 0)
          .map((g) => ({
            name: g.name || '',
            required: Number(g.min_select ?? 0) > 0,
            options: (g.options ?? []).map((o) => ({
              uuid: o.uuid || '',
              name: o.name || '',
              price_delta: Number(o.price_delta ?? 0) || 0,
              is_available: o.is_available !== false,
            })),
          })),
      });
    });
  });
  return out;
};
