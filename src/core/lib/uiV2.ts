/**
 * Hamkor 2.0 bayrog'i (`ui_v2`). Yangi interfeys eski panel bilan yonma-yon quriladi va shu
 * bayroq bilan yoqiladi: pilot kafelarda — qurilmada, keyin hammaga. Qaytish — bitta bosish.
 *
 * Hozircha qurilma darajasida (localStorage). `#/kassa?v2=1` — yoqadi, `?v2=0` — o'chiradi.
 */
const KEY = 'milliygo:ui_v2';

export const isUiV2 = (): boolean => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

export const setUiV2 = (on: boolean) => {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    /* maxfiy rejim */
  }
};

/** URL'dagi `v2=1|0` ni o'qib bayroqni o'rnatadi (pilotda havola bilan yoqish uchun) */
export const applyUiV2Param = (search: string) => {
  const v = new URLSearchParams(search).get('v2');
  if (v === '1') setUiV2(true);
  if (v === '0') setUiV2(false);
};
