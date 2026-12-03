import { analyzePuzzle, grade, seededPuzzle, type Puzzle } from '../../src/engine';
import type { GameState, Move } from '../../src/store/gameStore';

/** Testler için: bulmacayı grader sırasıyla çözen sahte bir oyun kurar. */
export interface Plan {
  /** Hücre başına ek bekleme (ms), varsayılan 5 sn. */
  waits?: Record<number, number>;
  /** Önce yanlış rakam yazılan hücreler. */
  mistakes?: number[];
  /** İpucuyla yerleşen hücreler. */
  hints?: number[];
  /** Bu kadar hücre yerleştikten sonra dur (kaybetme/yarım). */
  stopAfter?: number;
  status?: GameState['status'];
}

export function puzzleOf(d: 'kolay' | 'orta' | 'zor' | 'uzman', seed: number): Puzzle {
  return seededPuzzle(d, seed);
}

export function order(puzzle: number[]): number[] {
  return grade(puzzle).steps.flatMap((s) => s.placements.map((p) => p.cell));
}

export function playGame(p: Puzzle, plan: Plan = {}): GameState {
  const moves: Move[] = [];
  let t = 0;
  const cells = order(p.puzzle).slice(0, plan.stopAfter);
  for (const cell of cells) {
    t += plan.waits?.[cell] ?? 5_000;
    const digit = p.solution[cell];
    if (plan.mistakes?.includes(cell)) {
      moves.push({ t: t - 1_000, cell, kind: 'yaz', digit: (digit % 9) + 1, correct: false });
    }
    if (plan.hints?.includes(cell)) moves.push({ t, cell, kind: 'ipucu', digit, correct: true });
    else moves.push({ t, cell, kind: 'yaz', digit, correct: true });
  }
  const status = plan.status ?? (plan.stopAfter !== undefined ? 'lost' : 'won');
  return {
    id: 'x',
    mode: 'normal',
    difficulty: p.difficulty,
    puzzle: p.puzzle,
    solution: p.solution,
    values: p.puzzle.slice(),
    notes: new Array(81).fill(0),
    mistakes: plan.mistakes?.length ?? 0,
    hintsLeft: 3,
    hintsUsed: plan.hints?.length ?? 0,
    elapsedMs: t,
    status,
    assisted: false,
    startedAt: 0,
    moves,
  };
}

export { analyzePuzzle };
