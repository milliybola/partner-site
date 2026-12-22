import { useRejectReason } from '../../../core/components/RejectReasonProvider';
import { isCashier } from '../../../core/lib/session';
import { t } from '../../../core/i18n';

/**
 * Egasi qarori (2026-12-22): kassir buyurtmadagi mahsulotni olib tashlasa/kamaytirsa — sabab majburiy
 * (server: 400 ITEM_REASON_REQUIRED; sabab buyurtma tarixiga yoziladi). Ega va menejer sababsiz.
 *
 * Natija: `undefined` — sabab kerak emas (kassir emas, odatdagi tasdiq ishlatiladi);
 * `null` — kassir oynani yopdi (amal bekor); matn — sabab.
 */
export const useItemCutReason = () => {
  const ask = useRejectReason();
  return async (label: string): Promise<string | null | undefined> => {
    if (!isCashier()) return undefined;
    return ask({
      title: t('cut.title', { n: label }),
      hint: t('cut.hint'),
      presets: [t('cut.customer'), t('cut.mistake'), t('cut.outOfStock'), t('cut.replaced')],
      otherLabel: t('cancel.reasonOther'),
      placeholder: t('cut.placeholder'),
      confirmText: t('cut.confirm'),
      backText: t('cancel.back'),
    });
  };
};
