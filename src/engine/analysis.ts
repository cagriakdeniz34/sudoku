import { TECHNIQUE_LEVEL, TECHNIQUE_WEIGHT, grade, type Technique } from './grader';

/**
 * Faz 10.2 — hücre → teknik eşlemesi. Grader'ın başlangıç bulmacasından ürettiği çözüm yolu
 * kullanılır. Bir bulmacanın birden fazla mantıklı çözüm yolu olabilir; oyuncu başka bir sırayla
 * çözmüş olabilir. Bu yüzden eşleme YAKLAŞIKTIR; raporlarda kesin dil kullanılmaz.
 */
export interface PuzzleAnalysis {
  solved: boolean;
  /** Her hücre: o hücreyi yerleştiren adımın tekniği (verilenler ve ulaşılamayanlar: null). */
  placedBy: (Technique | null)[];
  /**
   * Her hücre: o yerleştirmeye giden adımlarda (bir önceki yerleştirmeden bu yana yapılan
   * aday elemeleri dahil) gereken en zor teknik. "Bu hücre için ne gerekiyordu?" sorusunun
   * cevabı budur: önündeki X-Wing elemesi bir tek adayı açtıysa hücre X-Wing sayılır.
   */
  cellTechnique: (Technique | null)[];
  /** Çözüm yolunda her tekniğin adım sayısı. */
  counts: Partial<Record<Technique, number>>;
  hardest: Technique | null;
}

/** Hangisi daha zor: önce seviye, sonra ağırlık. */
export function harderTechnique(a: Technique | null, b: Technique | null): Technique | null {
  if (!a) return b;
  if (!b) return a;
  if (TECHNIQUE_LEVEL[a] !== TECHNIQUE_LEVEL[b]) {
    return TECHNIQUE_LEVEL[a] > TECHNIQUE_LEVEL[b] ? a : b;
  }
  return TECHNIQUE_WEIGHT[a] >= TECHNIQUE_WEIGHT[b] ? a : b;
}

export function analyzePuzzle(puzzle: number[]): PuzzleAnalysis {
  const result = grade(puzzle);
  const placedBy: (Technique | null)[] = new Array(81).fill(null);
  const cellTechnique: (Technique | null)[] = new Array(81).fill(null);
  const counts: Partial<Record<Technique, number>> = {};
  let pending: Technique | null = null;
  for (const step of result.steps) {
    counts[step.technique] = (counts[step.technique] ?? 0) + 1;
    pending = harderTechnique(pending, step.technique);
    if (step.placements.length === 0) continue;
    for (const { cell } of step.placements) {
      placedBy[cell] = step.technique;
      cellTechnique[cell] = pending;
    }
    pending = null;
  }
  return { solved: result.solved, placedBy, cellTechnique, counts, hardest: result.hardest };
}
