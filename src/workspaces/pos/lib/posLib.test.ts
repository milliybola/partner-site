import { describe, expect, it } from 'vitest';
import { findProducts, matchScore, mergeLines, normalize, parseCommand } from './parseCommand';
import { computeJobs } from './nextJob';
import { elapsedTone } from '../../../design-system/tokens';

const MENU = [
  { uuid: 'osh', name: "Osh (to'y oshi)" },
  { uuid: 'osh2', name: 'Choyxona oshi' },
  { uuid: 'kchoy', name: "Ko'k choy" },
  { uuid: 'qchoy', name: 'Qora choy' },
  { uuid: 'non', name: 'Non' },
  { uuid: 'lag', name: "Lag'mon" },
  { uuid: 'xor', name: "Xo'rda" },
  { uuid: 'kola', name: 'Coca-Cola 1 L' },
];

describe('normalize', () => {
  it('kirill, tutuq belgisi va x/h', () => {
    expect(normalize('Лагмон')).toBe('lagmon');
    expect(normalize("Lag'mon")).toBe('lagmon');
    expect(normalize('Lagʻmon')).toBe('lagmon');
    expect(normalize('Xo‘rda')).toBe(normalize('horda'));
  });
});

describe('parseCommand', () => {
  it('«3 osh 2 choy non» → 3 qator', () => {
    const r = parseCommand('3 osh 2 choy non', MENU);
    expect(r.map((l) => [l.qty, l.product?.uuid])).toEqual([
      [3, 'osh'],
      [2, 'kchoy'],
      [1, 'non'],
    ]);
    expect(r[0].alternatives.map((p) => p.uuid)).toContain('osh2');
    expect(r[1].alternatives.map((p) => p.uuid)).toContain('qchoy');
  });

  it('3x, x2, 2ta va sondan keyin yozilgan miqdor', () => {
    expect(parseCommand('3x lagmon x2 non', MENU).map((l) => l.qty)).toEqual([3, 2]);
    expect(parseCommand('2ta kola', MENU)[0]).toMatchObject({ qty: 2, product: { uuid: 'kola' } });
    expect(parseCommand('lagmon 3', MENU)[0]).toMatchObject({ qty: 3, product: { uuid: 'lag' } });
  });

  it('kirill va bitta harf xatosi', () => {
    expect(parseCommand('2 лагмон', MENU)[0].product?.uuid).toBe('lag');
    expect(parseCommand('lagmin', MENU)[0].product?.uuid).toBe('lag');
  });

  it('topilmagan so‘z alohida qoladi', () => {
    const r = parseCommand('2 pitsa non', MENU);
    expect(r[0]).toMatchObject({ qty: 2, product: null, query: 'pitsa' });
    expect(r[1].product?.uuid).toBe('non');
  });

  it('bir xil taomlar birlashadi', () => {
    expect(mergeLines(parseCommand('2 non 1 non', MENU))).toHaveLength(1);
    expect(mergeLines(parseCommand('2 non 1 non', MENU))[0].qty).toBe(3);
  });

  it('bo‘sh matn', () => {
    expect(parseCommand('   ', MENU)).toEqual([]);
  });
});

describe('matchScore / findProducts', () => {
  it('to‘liq mos eng yuqori', () => {
    expect(matchScore('Non', 'non')).toBe(100);
    expect(findProducts(MENU, 'osh')[0].uuid).toBe('osh');
  });
});

describe('computeJobs', () => {
  const minutesOf = (iso: string) => Number(iso);
  it('tartib: yangi > stolga tayyor > berish > uzoq stol', () => {
    const jobs = computeJobs(
      [
        { uuid: 't1', table_number: '1', current_order: { uuid: 'o1', status: 'PREPARING', created_at: '52' } },
        { uuid: 't7', table_number: '7', current_order: { uuid: 'o7', status: 'READY_FOR_PICKUP', created_at: '22' } },
        { uuid: 't2', table_number: '2', current_order: { uuid: 'o2', status: 'PREPARING', created_at: '12' } },
        { uuid: 't3', table_number: '3', current_order: null },
      ],
      [
        { uuid: 'a', status: 'READY_FOR_PICKUP', created_at: '9' },
        { uuid: 'b', status: 'PENDING', created_at: '3' },
        { uuid: 'c', status: 'PENDING', created_at: '6' },
        { uuid: 'd', status: 'PREPARING', created_at: '30' },
      ],
      minutesOf,
    );
    expect(jobs.map((j) => j.kind)).toEqual(['accept', 'accept', 'serveTable', 'handOver', 'longTable']);
    expect(jobs[0].kind === 'accept' && jobs[0].order.uuid).toBe('c');
  });
});

describe('elapsedTone', () => {
  it('stol chegaralari', () => {
    expect(elapsedTone(19, 'table')).toBe('ok');
    expect(elapsedTone(20, 'table')).toBe('warn');
    expect(elapsedTone(40, 'table')).toBe('bad');
  });
});
