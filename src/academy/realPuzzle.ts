import { GENERATOR_VERSION, type Technique } from '../engine';
import { savedCode, useGameStore } from '../store/gameStore';
import { primeSeeded } from '../store/seededCache';
import { ACADEMY_GENERATOR_VERSION, puzzlesFor } from './data';

/**
 * "Gerçek bulmacada dene" (Faz 11.3): tekniği gerektiren (hardest == teknik) paketle gelen tam
 * bulmacalardan birini kodlu oyun olarak açar. Bulmaca çalışma anında üretilmez; kodu olduğu
 * için paylaşılabilir. `turn` sırayla farklı bulmaca seçmek içindir. Açılamazsa false.
 */
export function openTechniquePuzzle(t: Technique, turn = 0): boolean {
  const list = puzzlesFor(t);
  if (list.length === 0 || ACADEMY_GENERATOR_VERSION !== GENERATOR_VERSION) return false;
  const p = list[((turn % list.length) + list.length) % list.length];
  primeSeeded(p.difficulty, p.seed, {
    puzzle: p.puzzle,
    solution: p.solution,
    difficulty: p.difficulty,
    clues: p.puzzle.filter(Boolean).length,
  });
  const store = useGameStore.getState();
  const ok = store.startCode({
    version: GENERATOR_VERSION,
    difficulty: p.difficulty,
    seed: p.seed,
  });
  return ok && savedCode(useGameStore.getState()) !== null;
}
