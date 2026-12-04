import { describe, expect, it } from 'vitest';
import { kitchenTotals } from './printing';

describe('oshxona chekidagi JAMI', () => {
  it('kombo ichidagi pitsalar kombo soniga ko\'paytiriladi, alohida buyurtma ham qo\'shiladi', () => {
    expect(
      kitchenTotals([
        { name: "Yangi yil to'plami", quantity: 2, options: 'Margarita, Margarita, Peperoni', combo: ['Margarita', 'Margarita', 'Peperoni'] },
        { name: 'Margarita', quantity: 1 },
        { name: "Go'shtli", quantity: 1, options: 'Katta' },
        { name: 'Lavash', quantity: 3 },
      ]),
    ).toEqual([
      { name: 'Margarita', quantity: 5 },
      { name: 'Peperoni', quantity: 2 },
    ]);
  });

  it("kombo bo'lmasa jami chiqmaydi", () => {
    expect(kitchenTotals([{ name: 'Lavash', quantity: 2 }])).toEqual([]);
  });

  it("o'lchamli kombo tanlovi alohida o'lchamli buyurtma bilan qo'shiladi", () => {
    expect(
      kitchenTotals([
        { name: 'Kombo', quantity: 1, combo: ["Go'shtli (Kichik)"] },
        { name: "Go'shtli", quantity: 2, options: 'Kichik' },
      ]),
    ).toEqual([{ name: "Go'shtli (Kichik)", quantity: 3 }]);
  });
});
