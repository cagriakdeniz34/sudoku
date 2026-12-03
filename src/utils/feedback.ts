import { B, C, R } from '../engine';
import type { GameState } from '../store/gameStore';

/** Bölüm 9.5 — titreşim olayları. */
export type FeedbackEvent = 'select' | 'correct' | 'error' | 'group' | 'win';

const inGroup = (i: number, j: number, kind: 'r' | 'c' | 'b') =>
  kind === 'r' ? R(i) === R(j) : kind === 'c' ? C(i) === C(j) : B(i) === B(j);

/** i hücresini içeren satır, sütun veya kutudan biri tamamen doğru mu. */
function completesGroup(g: GameState, i: number): boolean {
  return (['r', 'c', 'b'] as const).some((kind) => {
    for (let j = 0; j < 81; j++) {
      if (inGroup(i, j, kind) && g.values[j] !== g.solution[j]) return false;
    }
    return true;
  });
}

/**
 * İki oyun durumu arasındaki değişiklikten titreşim olayını çıkarır (yoksa null).
 * showMistakes kapalıyken doğru/yanlış ayrımı titreşimle de belli edilmez.
 */
export function detectFeedback(
  prev: GameState | null,
  next: GameState | null,
  showMistakes: boolean,
): FeedbackEvent | null {
  if (!prev || !next || prev.id !== next.id || prev.values === next.values) return null;
  if (prev.status === 'playing' && next.status === 'won') return 'win';
  if (next.mistakes > prev.mistakes) return showMistakes ? 'error' : 'select';

  let placed = -1;
  for (let i = 0; i < 81; i++) {
    if (next.values[i] !== prev.values[i] && next.values[i] === next.solution[i]) {
      placed = i;
      break;
    }
  }
  if (placed < 0) return null;
  if (!showMistakes) return 'select';
  return completesGroup(next, placed) ? 'group' : 'correct';
}
