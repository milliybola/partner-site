import { describe, expect, it } from 'vitest';
import { combos, emptyVariants, enabledCombos, rowKey, validateVariants, variantsFromApi, variantsPayload } from './variantForm';
import type { VariantState } from './variantForm';

const withRows = (s: VariantState, rows: Record<string, Partial<VariantState['rows'][string]>>): VariantState => ({
  ...s,
  rows: Object.fromEntries(
    Object.entries(rows).map(([k, r]) => [k, { enabled: true, price: '', sale: '', stock: '0', sku: '', barcode: '', ...r }]),
  ),
});

describe('variantForm', () => {
  it('builds all combinations in axis order', () => {
    const s: VariantState = { ...emptyVariants(), axes: [{ name: 'Rang', values: ["Ko'k", 'Kumush'] }, { name: 'Xotira', values: ['128', '256'] }] };
    expect(combos(s)).toEqual([
      ["Ko'k", '128'],
      ["Ko'k", '256'],
      ['Kumush', '128'],
      ['Kumush', '256'],
    ]);
  });

  it('validates price, sale and stock of enabled rows only', () => {
    const base: VariantState = { ...emptyVariants(), axes: [{ name: 'Rang', values: ['Qora', 'Oq'] }] };
    expect(validateVariants(base)).toMatch(/narxini/);
    const ok = withRows(base, { [rowKey(['Qora'])]: { price: '100' }, [rowKey(['Oq'])]: { enabled: false } });
    expect(validateVariants(ok)).toBeNull();
    const badSale = withRows(base, { [rowKey(['Qora'])]: { price: '100', sale: '150' }, [rowKey(['Oq'])]: { enabled: false } });
    expect(validateVariants(badSale)).toMatch(/chegirmali/);
    const none = withRows(base, { [rowKey(['Qora'])]: { enabled: false }, [rowKey(['Oq'])]: { enabled: false } });
    expect(validateVariants(none)).toMatch(/Kamida/);
    expect(validateVariants(emptyVariants())).toBeNull();
  });

  it('round-trips API data and keeps the main variant first', () => {
    const s = variantsFromApi({
      axes: ['Rang', 'Xotira'],
      title: 'Nova',
      variants: [
        { uuid: 'm', is_main: true, values: { Rang: 'Kumush', Xotira: '256' }, price: 400, sale_price: null, stock: 2, sku: 'A', barcode: '' },
        { uuid: 'c1', values: { Rang: "Ko'k", Xotira: '128' }, price: 300, sale_price: 290, stock: 5, sku: '', barcode: '' },
      ],
    });
    expect(s.hadVariants).toBe(true);
    expect(s.axes.map((a) => a.values)).toEqual([['Kumush', "Ko'k"], ['256', '128']]);
    // ro'yxatda yo'q juftliklar o'chiq ko'rinadi
    expect(enabledCombos(s)).toEqual([
      ['Kumush', '256'],
      ["Ko'k", '128'],
    ]);
    const p = variantsPayload(s, 'm');
    expect(p.axes).toEqual(['Rang', 'Xotira']);
    expect(p.variants[0]).toMatchObject({ uuid: 'm', values: { Rang: 'Kumush', Xotira: '256' }, price: 400, stock: 2 });
    expect(p.variants[1]).toMatchObject({ uuid: 'c1', sale_price: 290 });
  });

  it('new product: first row becomes the main product', () => {
    const s = withRows({ ...emptyVariants(), axes: [{ name: 'Rang', values: ['Qora', 'Oq'] }] }, {
      [rowKey(['Qora'])]: { price: '10' },
      [rowKey(['Oq'])]: { price: '12' },
    });
    const p = variantsPayload(s, 'new-uuid');
    expect(p.variants.map((v) => v.uuid)).toEqual(['new-uuid', undefined]);
    expect(variantsPayload({ ...s, axes: [] }, 'x')).toEqual({ axes: [], variants: [] });
  });
});
