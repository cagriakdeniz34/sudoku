import { generateSteps, type Puzzle } from './generator';
import { grade, type Difficulty } from './grader';
import { mulberry32 } from './rng';
import { GENERATOR_VERSION } from './version';

/**
 * Tohumdan belirlenimci bulmaca (Faz 9): bulmaca kodu, günlük ve haftalık bulmaca bu yolu
 * kullanır. Her zaman simetrik ve `exact` üretilir (en yakın sonuca düşülmez: "Zor" kodu her
 * zaman gerçekten zor açar); oyuncunun ayarları etkilemez. Böylece aynı (sürüm, zorluk, tohum)
 * her cihazda aynı bulmacayı verir. Önceden üretim önbelleğinin simetrik yolu da aynıdır.
 */
export const SEEDED_SYMMETRIC = true;

/** Bu sürümün desteklediği üretici sürümleri. Eski bir sürüm ileride burada korunur. */
export const isSupportedVersion = (v: number): boolean =>
  Number.isInteger(v) && v >= 1 && v <= GENERATOR_VERSION;

/** Dilimlere bölünebilir (arka plan) üretim; sonucu `seededPuzzle` ile aynıdır. */
export function seededSteps(
  difficulty: Difficulty,
  seed: number,
  version: number = GENERATOR_VERSION,
): Generator<void, Puzzle, void> {
  if (!isSupportedVersion(version)) throw new Error(`Desteklenmeyen üretici sürümü: ${version}`);
  // Sürüm 1: bugünkü üretici. (Sürüm 2 gelirse 1'in yolu burada ayrı tutulur.)
  return generateSteps(difficulty, mulberry32(seed), { symmetric: SEEDED_SYMMETRIC, exact: true });
}

/** Tohumdan bulmacayı tek seferde üretir. */
export function seededPuzzle(
  difficulty: Difficulty,
  seed: number,
  version: number = GENERATOR_VERSION,
): Puzzle {
  const it = seededSteps(difficulty, seed, version);
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}

/**
 * Sınırlı denemeli (exact olmayan) simetrik üretimin sonucu tohumlu yolla aynı mı? İki yol,
 * istenen zorluk sınırlı denemeler içinde bulunduysa aynı bulmacayı verir; anlık üretim en
 * yakın sonuca düştüyse farklıdır ve o bulmacanın kodu olmaz.
 */
export const matchesSeeded = (p: Puzzle, difficulty: Difficulty): boolean =>
  grade(p.puzzle).difficulty === difficulty;
