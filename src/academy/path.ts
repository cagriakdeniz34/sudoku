import type { Technique } from '../engine';

/**
 * Faz 11.1 — yetenek yolu: teknikler grader seviyelerine göre kolaydan zora dizilir.
 * Tek aday → Gizli tek → Açık ikili → Kutu-çizgi (gösteren ikili, kutu–çizgi) → Açık üçlü →
 * Gizli ikili/üçlü → X-Wing → Swordfish → XY-Wing.
 */
export const ACADEMY_PATH: Technique[] = [
  'nakedSingle',
  'hiddenSingle',
  'nakedPair',
  'pointing',
  'boxLine',
  'nakedTriple',
  'hiddenPair',
  'hiddenTriple',
  'xWing',
  'swordfish',
  'xyWing',
];

/** Rakam yerleştiren teknikler; diğerleri aday eler. */
export const isPlacementTechnique = (t: Technique): boolean =>
  t === 'nakedSingle' || t === 'hiddenSingle';

/** Baştan açık teknik sayısı. */
export const OPEN_FROM_START = 2;

/** Bir turdaki alıştırma sayısı. */
export const ROUND_SIZE = 3;

export const isTechnique = (v: unknown): v is Technique =>
  typeof v === 'string' && (ACADEMY_PATH as string[]).includes(v);

/**
 * Tekniğin kilidi açık mı: ilk iki teknik baştan açık; sonrakiler, yoldaki bir önceki tekniğin
 * en az bir turu tamamlanınca (en az 1 yıldız) açılır.
 */
export function isUnlocked(t: Technique, stars: Partial<Record<Technique, number>>): boolean {
  const k = ACADEMY_PATH.indexOf(t);
  if (k < OPEN_FROM_START) return true;
  return (stars[ACADEMY_PATH[k - 1]] ?? 0) >= 1;
}

/** Tur yıldızı (Faz 11.3): 3 = hatasız, 2 = bir ipucuyla (tek yanlış), 1 = tamamlandı. */
export function roundStars(wrongs: number): 1 | 2 | 3 {
  if (wrongs <= 0) return 3;
  if (wrongs === 1) return 2;
  return 1;
}

/** "★★☆" ve ekran okuyucu metni. */
export function starText(n: number): { text: string; label: string } {
  const k = Math.max(0, Math.min(3, n));
  return {
    text: '★'.repeat(k) + '☆'.repeat(3 - k),
    label: k ? `${k} yıldız` : 'henüz tamamlanmadı',
  };
}
