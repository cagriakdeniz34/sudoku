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

/** Bölüm 9.4 — tahta animasyonları. */
export type EffectKind = 'pop' | 'shake' | 'flash' | 'wave';

export interface BoardEffect {
  /** Hücre → animasyon türü ve başlama gecikmesi (ms). */
  cells: Map<number, { kind: EffectKind; delay: number }>;
}

/** Grup tamamlamada hücreler arası gecikme (Bölüm 9.4: 30 ms). */
export const GROUP_STEP_MS = 30;
/** Kazanma dalgasında merkezden her halka için gecikme. */
export const WAVE_STEP_MS = 70;

/** i hücresini içeren ve tamamen doğru olan birimlerin hücreleri. */
function completedGroups(g: GameState, i: number): number[][] {
  const out: number[][] = [];
  for (const kind of ['r', 'c', 'b'] as const) {
    const cells: number[] = [];
    let full = true;
    for (let j = 0; j < 81; j++) {
      if (!inGroup(i, j, kind)) continue;
      if (g.values[j] !== g.solution[j]) full = false;
      cells.push(j);
    }
    if (full) out.push(cells);
  }
  return out;
}

/**
 * İki oyun durumu arasındaki değişiklikten tahta animasyonunu çıkarır (yoksa null):
 * - doğru rakam: o hücrede "pop" (ölçek 1 → 1.18 → 1);
 * - hata: o hücrede yatay titreme;
 * - grup tamamlama: tamamlanan satır/sütun/kutu hücreleri, yerleştirilen hücreden uzaklaştıkça
 *   30 ms arayla parlar;
 * - kazanma: tüm tahta merkezden dışa dalga.
 * showMistakes kapalıyken doğru/yanlış ayrımı belli edilmez: her yerleştirme aynı "pop"u alır,
 * grup parlaması gösterilmez.
 */
export function detectBoardEffect(
  prev: GameState | null,
  next: GameState | null,
  showMistakes: boolean,
): BoardEffect | null {
  if (!prev || !next || prev.id !== next.id || prev.values === next.values) return null;
  const cells: BoardEffect['cells'] = new Map();

  if (prev.status === 'playing' && next.status === 'won') {
    for (let i = 0; i < 81; i++) {
      const ring = Math.max(Math.abs(R(i) - 4), Math.abs(C(i) - 4));
      cells.set(i, { kind: 'wave', delay: ring * WAVE_STEP_MS });
    }
    return { cells };
  }

  let placed = -1;
  for (let i = 0; i < 81; i++) {
    if (next.values[i] !== 0 && next.values[i] !== prev.values[i]) {
      placed = i;
      break;
    }
  }
  if (placed < 0) return null; // silme, not, geri alma: animasyon yok

  const correct = next.values[placed] === next.solution[placed];
  if (!showMistakes) {
    cells.set(placed, { kind: 'pop', delay: 0 });
    return { cells };
  }
  if (!correct) {
    cells.set(placed, { kind: 'shake', delay: 0 });
    return { cells };
  }
  for (const group of completedGroups(next, placed)) {
    for (const j of group) {
      if (j === placed) continue;
      const dist = Math.max(Math.abs(R(j) - R(placed)), Math.abs(C(j) - C(placed)));
      const delay = dist * GROUP_STEP_MS;
      const old = cells.get(j);
      if (!old || delay < old.delay) cells.set(j, { kind: 'flash', delay });
    }
  }
  cells.set(placed, { kind: 'pop', delay: 0 });
  return { cells };
}

/** Rakamın ilgi hâli eki: "5'in", "6'nın", "9'un". */
export const GENITIVE: Record<number, string> = {
  1: "1'in",
  2: "2'nin",
  3: "3'ün",
  4: "4'ün",
  5: "5'in",
  6: "6'nın",
  7: "7'nin",
  8: "8'in",
  9: "9'un",
};

interface LockState {
  lockMode: boolean;
  lockedDigit: number | null;
  game: GameState | null;
}

/**
 * Sayı kilidi duyurusu: kilit açılınca, sayı değişince ve kapanınca. Kilitli sayının hepsi
 * yerleşip kilit kendiliğinden kapandıysa bu da söylenir. Değişiklik yoksa null.
 */
export function lockAnnouncement(prev: LockState, next: LockState): string | null {
  if (prev.lockMode === next.lockMode && prev.lockedDigit === next.lockedDigit) return null;
  if (!next.lockMode) {
    const d = prev.lockedDigit;
    const g = next.game;
    const done =
      d !== null && g && g.values.filter((v, i) => v === d && g.solution[i] === d).length === 9;
    return done ? `${GENITIVE[d!]} hepsi yerleşti, sayı kilidi kapandı.` : 'Sayı kilidi kapalı.';
  }
  if (next.lockedDigit === null) return 'Sayı kilidi açık, bir sayı seç.';
  return `Sayı kilidi açık, ${next.lockedDigit} kilitli.`;
}

const GROUP_NAMES = { r: 'satır', c: 'sütun', b: 'kutu' } as const;

/**
 * Ekran okuyucu duyurusu (Bölüm 15): hamlenin sonucu sesli bildirilir, çünkü hücre etiketi
 * değişse de ekran okuyucu onu kendiliğinden yeniden okumaz. showMistakes kapalıyken doğru/yanlış
 * ayrımı duyurulmaz (görsel ve titreşimle aynı kural). Duyurulacak bir şey yoksa null.
 */
export function announcementFor(
  prev: GameState | null,
  next: GameState | null,
  showMistakes: boolean,
): string | null {
  if (!prev || !next || prev.id !== next.id || prev.values === next.values) return null;
  if (prev.status === 'playing' && next.status === 'won') return 'Tebrikler, bulmaca çözüldü.';
  if (prev.status === 'playing' && next.status === 'lost') return 'Oyun bitti, hata hakkın doldu.';
  let placed = -1;
  for (let i = 0; i < 81; i++) {
    if (next.values[i] !== 0 && next.values[i] !== prev.values[i]) {
      placed = i;
      break;
    }
  }
  if (placed < 0) return null;
  const d = next.values[placed];
  if (!showMistakes) return `${d} yazıldı.`;
  if (d !== next.solution[placed]) return `${d} yanlış. Hata ${next.mistakes}.`;
  const done = (['r', 'c', 'b'] as const).filter((kind) => {
    for (let j = 0; j < 81; j++) {
      if (inGroup(placed, j, kind) && next.values[j] !== next.solution[j]) return false;
    }
    return true;
  });
  if (done.length === 0) return `${d} doğru.`;
  const names = done.map((k) => GROUP_NAMES[k]);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} ve ${names.at(-1)}` : names[0];
  return `${d} doğru, ${list} tamamlandı.`;
}
