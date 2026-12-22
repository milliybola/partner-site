/**
 * Kassa F2 qatori: «3 osh 2 choy non» → [3 × Osh, 2 × Choy, 1 × Non].
 *
 * Qoidalar:
 *  - Son yangi qatorni boshlaydi (3, 3x, x3, 3ta). Sonsiz so'z — 1 dona.
 *  - Sondan keyingi so'zlar menyudan eng uzun mos nom bo'yicha bo'linadi: «choy non» → choy + non.
 *  - Lotin/kirill, tutuq belgisi (o', g'), x/h va bitta harf xatosi farq qilmaydi.
 *  - Bir nechta mos taom bo'lsa — eng yaxshi mos keluvchi tanlanadi, qolganlari `alternatives` (Tab bilan almashadi).
 */

export interface CommandProduct {
  uuid: string;
  name: string;
}

export interface ParsedLine<P extends CommandProduct = CommandProduct> {
  qty: number;
  /** Foydalanuvchi yozgan qism (normallangan) */
  query: string;
  product: P | null;
  alternatives: P[];
}

const CYR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l',
  м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
};

/** Kichik harf, kirill → lotin, tutuq belgilari va tinish olib tashlanadi, x → h */
export const normalize = (s: string): string =>
  s
    .toLowerCase()
    .split('')
    .map((c) => CYR[c] ?? c)
    .join('')
    .replace(/[ʻʼ'`‘’]/g, '')
    .replace(/x/g, 'h')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const QTY_RE = /^(?:(\d{1,3})(?:h|ta)?|h(\d{1,3}))$/; // x → h normallangan

const qtyOf = (tok: string): number | null => {
  const m = QTY_RE.exec(tok);
  if (!m) return null;
  const n = Number(m[1] ?? m[2]);
  return n > 0 ? n : null;
};

/** Ikki so'z orasidagi farq ≤ 1 tahrir (Levenshtein, faqat 0/1 bilish uchun) */
const withinOne = (a: string, b: string): boolean => {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
};

/** Mahsulot nomi so'rovga qanchalik mos (0 — mos emas) */
export const matchScore = (name: string, query: string): number => {
  const n = normalize(name);
  const q = normalize(query);
  if (!q) return 0;
  if (n === q) return 100;
  const nt = n.split(' ');
  const qt = q.split(' ');
  // «choy» → «Ko'k choy» (butun so'z) «Choyxona oshi» (so'z boshi) dan ustun
  if (qt.every((w) => nt.includes(w))) return n.startsWith(q) ? 90 : 85;
  if (n.startsWith(q)) return 70;
  if (qt.every((w) => nt.some((t) => t.startsWith(w)))) return 60;
  if (qt.every((w) => w.length >= 3 && nt.some((t) => withinOne(t.slice(0, w.length), w) || withinOne(t, w)))) return 40;
  return 0;
};

export const findProducts = <P extends CommandProduct>(products: P[], query: string, limit = 4): P[] =>
  products
    .map((p) => ({ p, s: matchScore(p.name, query) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.p.name.length - b.p.name.length)
    .slice(0, limit)
    .map((x) => x.p);

export const parseCommand = <P extends CommandProduct>(text: string, products: P[]): ParsedLine<P>[] => {
  const tokens = normalize(text).split(' ').filter(Boolean);
  const out: ParsedLine<P>[] = [];
  let i = 0;
  while (i < tokens.length) {
    let qty = 1;
    const q = qtyOf(tokens[i]);
    if (q !== null) {
      qty = q;
      i++;
    }
    const words: string[] = [];
    while (i < tokens.length && qtyOf(tokens[i]) === null) words.push(tokens[i++]);
    // «osh 3» — son so'zdan keyin: oldingi qatorning soni
    if (words.length === 0) {
      if (q !== null && out.length && out[out.length - 1].qty === 1) out[out.length - 1].qty = q;
      continue;
    }
    let j = 0;
    let first = true;
    while (j < words.length) {
      let done = false;
      for (let k = words.length; k > j; k--) {
        const query = words.slice(j, k).join(' ');
        const found = findProducts(products, query);
        if (found.length) {
          out.push({ qty: first ? qty : 1, query, product: found[0], alternatives: found.slice(1) });
          j = k;
          done = true;
          break;
        }
      }
      if (!done) {
        out.push({ qty: first ? qty : 1, query: words[j], product: null, alternatives: [] });
        j++;
      }
      first = false;
    }
  }
  return out;
};

/** Bir xil taomlar birlashtiriladi (2 choy + 1 choy = 3 choy); topilmaganlar alohida qoladi */
export const mergeLines = <P extends CommandProduct>(lines: ParsedLine<P>[]): ParsedLine<P>[] => {
  const out: ParsedLine<P>[] = [];
  for (const l of lines) {
    const same = l.product && out.find((o) => o.product?.uuid === l.product!.uuid);
    if (same) same.qty += l.qty;
    else out.push({ ...l });
  }
  return out;
};
