import type { Highlight } from '../components/Cell';

/** Tahtadaki bir hücrenin çizim bilgisi (Board ve akademi tahtası ortak kullanır). */
export interface CellVisual {
  value: number;
  notes: number;
  given: boolean;
  error: boolean;
  highlight: Highlight;
  crossed: boolean;
  /** Aday katmanı: gösterilecek adaylar (0 = notlar gösterilir). */
  markMask: number;
  /** Vurgulu (deseni oluşturan) adaylar. */
  markKeep: number;
  /** Üstü çizili (silinen) adaylar. */
  markStrike: number;
}

/** Akademi tahtasının katmanı: konumun üstüne çizilecek vurgular. */
export interface Overlay {
  /** Konumdaki adaylar gösterilsin mi (varsayılan: evet). */
  candidates?: boolean;
  /** Desen hücreleri ('hint' zemini). */
  pattern?: number[];
  /** Hedef hücre. */
  target?: number;
  /** Hedefe yazılmış rakam (çözüm gösterilirken veya oyuncu yazdığında). */
  placed?: { cell: number; digit: number; error?: boolean };
  /** Engelleyen dolu hücreler. */
  blockers?: number[];
  /** Rakamın gelemeyeceği hücreler (✕). */
  crossed?: number[];
  /** Hücre → vurgulu aday maskesi. */
  keep?: Map<number, number>;
  /** Hücre → üstü çizili aday maskesi. */
  strike?: Map<number, number>;
  /** Seçili hücre. */
  selected?: number | null;
}

/** Konum + katman → 81 hücrenin çizim bilgisi. */
export function buildVisuals(values: number[], cand: number[], o: Overlay = {}): CellVisual[] {
  const pattern = new Set(o.pattern ?? []);
  const blockers = new Set(o.blockers ?? []);
  const crossed = new Set(o.crossed ?? []);
  const showCand = o.candidates !== false;
  return values.map((v, i) => {
    let highlight: Highlight = 'none';
    if (i === o.selected) highlight = 'selected';
    else if (i === o.target) highlight = 'hintTarget';
    else if (blockers.has(i)) highlight = 'blocker';
    else if (pattern.has(i)) highlight = 'hint';
    const placed = o.placed && o.placed.cell === i ? o.placed : null;
    return {
      value: placed ? placed.digit : v,
      notes: 0,
      given: v !== 0,
      error: !!placed?.error,
      highlight,
      crossed: crossed.has(i),
      markMask: showCand && !placed ? cand[i] : 0,
      markKeep: o.keep?.get(i) ?? 0,
      markStrike: o.strike?.get(i) ?? 0,
    };
  });
}

/** Hücre/rakam listesini hücre → maske eşlemesine çevirir. */
export function maskMap(items: { cell: number; digit: number }[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const { cell, digit } of items) m.set(cell, (m.get(cell) ?? 0) | (1 << digit));
  return m;
}
