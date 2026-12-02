import type { Difficulty } from './grader';
import { Rng, shuffle } from './rng';
import { countSolutions, fillRandom } from './solver';

export interface Puzzle {
  puzzle: number[];
  solution: number[];
  difficulty: Difficulty;
  clues: number;
}

export interface GenerateOptions {
  symmetric: boolean;
  maxTries: number;
}

export const TARGET_CLUES: Record<Difficulty, number> = {
  kolay: 38,
  orta: 32,
  zor: 27,
  uzman: 23,
};

const DEFAULT_OPTIONS: GenerateOptions = { symmetric: true, maxTries: 40 };

/** Çözümden, tek çözümlülüğü koruyarak hedef ipucu sayısına kadar hücre siler. */
function carve(solution: number[], target: number, rng: Rng, symmetric: boolean): number[] {
  const p = solution.slice();
  let left = 81;
  const order = shuffle([...Array(81).keys()], rng);
  for (const i of order) {
    if (left <= target) break;
    if (!p[i]) continue;
    const j = 80 - i;
    const pair = symmetric && j !== i && p[j] !== 0;
    const vi = p[i];
    const vj = p[j];
    p[i] = 0;
    if (pair) p[j] = 0;
    if (countSolutions(p.slice(), 2) !== 1) {
      p[i] = vi;
      if (pair) p[j] = vj;
    } else {
      left -= pair ? 2 : 1;
    }
  }
  return p;
}

export function generate(
  difficulty: Difficulty,
  rng: Rng,
  options: Partial<GenerateOptions> = {},
): Puzzle {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const solution: number[] = new Array(81).fill(0);
  fillRandom(solution, rng);
  const puzzle = carve(solution, TARGET_CLUES[difficulty], rng, opts.symmetric);
  // TODO(Faz 5): grade(puzzle) ile zorluğu doğrula; eşleşmezse opts.maxTries kadar
  // yeniden üret, sonunda en yakın sonucu kabul et (Bölüm 5.5).
  return { puzzle, solution, difficulty, clues: puzzle.filter(Boolean).length };
}
