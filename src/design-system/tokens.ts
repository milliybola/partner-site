/**
 * Hamkor 2.0 dizayn tizimi — kod qoidalari (docs: D:\Milliy\docs\hamkor-2-dizayn-hujjati.html).
 *
 * Ranglarning o'zi `src/index.css` (CSS o'zgaruvchilari) va `tailwind.config.js` da. Bu fayl —
 * ularni QACHON ishlatish qoidalari va vaqt chegaralari: bitta joyda, sahifalar o'zicha tanlamaydi.
 *
 *  - Sariq (`brand`) — faqat asosiy amal va tanlangan element.
 *  - Yashil / sariq / qizil (`success` / `warning` / `danger`) — faqat holat va o'tgan vaqt.
 *  - Qolgan hamma narsa — oq va kulrang.
 */

/** Ikki zichlik: teginish (Kassa, Oshxona) va sichqoncha (Boshqaruv, Sozlash) */
export const DENSITY = {
  touch: { hit: 48, row: 56, text: 16 },
  mouse: { hit: 36, row: 44, text: 14 },
} as const;
export type Density = keyof typeof DENSITY;

/** Bo'shliq shkalasi (px). Tasodifiy qiymat yo'q: faqat shular */
export const SPACE = [4, 8, 12, 16, 24, 32, 48] as const;

/** Burchaklar: maydon 8 · tugma/karta 12 · panel 16 · oyna 24 */
export const RADIUS = { field: 8, control: 12, panel: 16, dialog: 24 } as const;

/** Vaqt rangi chegaralari (daqiqa). Stol, buyurtma va oshxona — shu jadvaldan */
export const ELAPSED = {
  /** Band stol: 20 daqiqagacha yashil, 40 gacha sariq, keyin qizil */
  table: { warn: 20, bad: 40 },
  /** Qabul qilinmagan yangi buyurtma: 5 daqiqada sariq, 10 da qizil */
  pending: { warn: 5, bad: 10 },
  /** Tayyor bo'lib kutayotgan buyurtma */
  ready: { warn: 5, bad: 15 },
  /** Oshxona chiptasi */
  kitchen: { warn: 15, bad: 25 },
} as const;
export type ElapsedKind = keyof typeof ELAPSED;

export type Tone = 'ok' | 'warn' | 'bad';

export const elapsedTone = (minutes: number, kind: ElapsedKind): Tone => {
  const l = ELAPSED[kind];
  return minutes >= l.bad ? 'bad' : minutes >= l.warn ? 'warn' : 'ok';
};

/** Tailwind sinflari — ton bo'yicha (matn, fon, chiziq) */
export const TONE_CLASS: Record<Tone, { text: string; soft: string; bar: string }> = {
  ok: { text: 'text-success-ink', soft: 'bg-success-soft', bar: 'bg-success' },
  warn: { text: 'text-warning-ink', soft: 'bg-warning-soft', bar: 'bg-warning' },
  bad: { text: 'text-danger-ink', soft: 'bg-danger-soft', bar: 'bg-danger' },
};

/** «Qaytarish» oynasi qancha turadi (ms) */
export const UNDO_MS = 5000;
