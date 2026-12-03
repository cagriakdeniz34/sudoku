import { CODE_ERROR_TEXT, GENERATOR_VERSION, decodeCode } from '../engine';
import type { DuelOpponent } from '../utils/duel';
import { savedCode, useGameStore } from './gameStore';
import { prepareSeeded } from './seededCache';

export type OpenResult = { ok: true } | { ok: false; message: string };

/**
 * Kodla oynama (Faz 9.4): kodu çözer, bulmacayı arayüzü kilitlemeden hazırlar ve kodlu oyunu
 * açar. Aynı kodla süren oyun varsa ona devam edilir. Menüdeki "Kodla oyna" ve bağlantılar
 * (sudoku://p/KOD, web ?p=KOD) bu yolu kullanır.
 */
export async function openPuzzleCode(
  text: string,
  duel: DuelOpponent | null = null,
): Promise<OpenResult> {
  const r = decodeCode(text, GENERATOR_VERSION);
  if (!r.ok) return { ok: false, message: CODE_ERROR_TEXT[r.error] };
  const current = savedCode(useGameStore.getState());
  if (current?.code !== r.code) await prepareSeeded(r.data.difficulty, r.data.seed);
  if (!useGameStore.getState().startCode(r.data, duel)) {
    return { ok: false, message: CODE_ERROR_TEXT.surum };
  }
  return { ok: true };
}
