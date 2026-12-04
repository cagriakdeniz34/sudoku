import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { CellVisual } from '../academy/visual';
import { B, C, R } from '../engine';
import { isWrong, useGameStore } from '../store/gameStore';
import type { Palette, ThemeStyle } from '../theme/colors';
import { detectBoardEffect, type BoardEffect } from '../utils/feedback';
import { useReduceMotion } from '../utils/motion';
import { BoardGrid, boardFootprint } from './BoardGrid';
import type { Highlight } from './Cell';

interface Props {
  size: number;
  colors: Palette;
  themeStyle: ThemeStyle;
  highlightPeers?: boolean;
  highlightSameDigits?: boolean;
  /** false: yanlış rakamlar oyun bitene kadar kırmızı gösterilmez (Bölüm 11). */
  showErrors?: boolean;
}

export { boardFootprint };

export function Board({
  size,
  colors,
  themeStyle,
  highlightPeers = true,
  highlightSameDigits = true,
  showErrors = true,
}: Props) {
  const game = useGameStore((s) => s.game);
  const selected = useGameStore((s) => s.selected);
  const select = useGameStore((s) => s.select);
  const hintInfo = useGameStore((s) => s.hintInfo);
  const reduceMotion = useReduceMotion();

  // Bölüm 9.4: store değişikliklerinden animasyon olayı çıkarılır; hareketi azalt açıksa yok.
  const [lastEffect, setEffect] = useState<(BoardEffect & { key: number }) | null>(null);
  const effect = reduceMotion ? null : lastEffect;
  const effectSeq = useRef(0);
  useEffect(() => {
    if (reduceMotion) return;
    return useGameStore.subscribe((s, prev) => {
      const e = detectBoardEffect(prev.game, s.game, showErrors);
      if (e) setEffect({ ...e, key: ++effectSeq.current });
    });
  }, [reduceMotion, showErrors]);

  const visuals = useMemo<CellVisual[]>(() => {
    if (!game) return [];
    const sel = selected;
    const selValue = sel !== null ? game.values[sel] : 0;
    // İpucu açıkken normal vurgular kapanır; yalnızca "neden"i anlatan katman gösterilir:
    // hedef hücre, engelleyen rakamlar, desen hücreleri, ✕ hücreleri ve aday katmanı.
    const hintCells = hintInfo ? new Set(hintInfo.cells) : null;
    const blockers = new Set(hintInfo?.blockers ?? []);
    const crossed = new Set(hintInfo?.crossed ?? []);
    const marks = new Map((hintInfo?.marks ?? []).map((m) => [m.cell, m]));
    return game.values.map((value, i) => {
      let highlight: Highlight = 'none';
      if (hintInfo && hintCells) {
        if (i === hintInfo.cell) highlight = 'hintTarget';
        else if (blockers.has(i)) highlight = 'blocker';
        else if (hintCells.has(i)) highlight = 'hint';
      } else if (sel !== null) {
        if (i === sel) highlight = 'selected';
        else if (highlightSameDigits && selValue !== 0 && value === selValue) highlight = 'same';
        else if (highlightPeers && (R(i) === R(sel) || C(i) === C(sel) || B(i) === B(sel)))
          highlight = 'peer';
      }
      return {
        value,
        notes: game.notes[i],
        given: game.puzzle[i] !== 0,
        error: (showErrors || game.status !== 'playing') && isWrong(game, i),
        highlight,
        crossed: crossed.has(i),
        markMask: marks.get(i)?.mask ?? 0,
        markKeep: marks.get(i)?.keep ?? 0,
        markStrike: marks.get(i)?.strike ?? 0,
      };
    });
  }, [game, selected, hintInfo, highlightPeers, highlightSameDigits, showErrors]);

  const onPress = useCallback((i: number) => select(i), [select]);

  if (!game) return null;

  return (
    <BoardGrid
      size={size}
      colors={colors}
      themeStyle={themeStyle}
      cells={visuals}
      onPress={onPress}
      effect={effect}
    />
  );
}
