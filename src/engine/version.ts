/**
 * Üretici sürümü (Faz 9.1). Bulmaca kodu ve günlük/haftalık bulmaca, aynı tohumun gelecekte de
 * aynı bulmacayı vermesine dayanır. Üreticide veya grader'da çıktıyı değiştiren her değişiklik
 * (aday sırası, deneme sayısı, teknik sırası...) eski kodları sessizce bozar.
 *
 * Altın testler (__tests__/engine/golden.test.ts) kırılırsa: ya değişikliği geri al ya da bu
 * sayıyı artırıp eski sürümün üretim yolunu `seededPuzzle` içinde koru. Kodda 3 bit ayrılır (1–7).
 */
export const GENERATOR_VERSION = 1;
