import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { B, C, R } from '../engine';
import { isWrong, useGameStore } from '../store/gameStore';
import type { Palette, ThemeStyle } from '../theme/colors';
import { detectBoardEffect, type BoardEffect } from '../utils/feedback';
import { useReduceMotion } from '../utils/motion';
import { Cell, type Highlight } from './Cell';

const THIN = 1;
const BASE_SHADOW = 12;

interface Props {
  size: number;
  colors: Palette;
  themeStyle: ThemeStyle;
  highlightPeers?: boolean;
  highlightSameDigits?: boolean;
  /** false: yanlış rakamlar oyun bitene kadar kırmızı gösterilmez (Bölüm 11). */
  showErrors?: boolean;
}

interface Visual {
  value: number;
  notes: number;
  given: boolean;
  error: boolean;
  highlight: Highlight;
  crossed: boolean;
  markMask: number;
  markKeep: number;
  markStrike: number;
}

/** Tahtanın kaplayacağı toplam yükseklik (taban gölgesi dahil). */
export const boardFootprint = (size: number): number => size + BASE_SHADOW;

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
  const tapCell = useGameStore((s) => s.tapCell);
  const hintInfo = useGameStore((s) => s.hintInfo);
  // Sayı kilidi: kilitli sayının tahtadaki tüm örnekleri vurgulanır (ipucu açıkken devre dışı).
  const lockedDigit = useGameStore((s) => (s.lockMode ? s.lockedDigit : null));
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

  const { radius, borderOuter, borderBox } = themeStyle;
  const cellSize = (size - borderOuter * 2 - THIN * 6 - borderBox * 2) / 9;

  const visuals = useMemo<Visual[]>(() => {
    if (!game) return [];
    const sel = selected;
    // Kilit açıksa "aynı sayı" vurgusu kilitli sayıya göre yapılır (ayardan bağımsız).
    const selValue = lockedDigit ?? (sel !== null ? game.values[sel] : 0);
    const sameOn = lockedDigit !== null || highlightSameDigits;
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
      } else if (sel !== null || lockedDigit !== null) {
        if (i === sel) highlight = 'selected';
        else if (sameOn && selValue !== 0 && value === selValue) highlight = 'same';
        else if (
          highlightPeers &&
          sel !== null &&
          (R(i) === R(sel) || C(i) === C(sel) || B(i) === B(sel))
        )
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
  }, [game, selected, hintInfo, lockedDigit, highlightPeers, highlightSameDigits, showErrors]);

  const onPress = useCallback((i: number) => tapCell(i), [tapCell]);

  if (!game) return null;

  const sep = (k: number) => (k === 2 || k === 5 ? borderBox : THIN);
  const sepColor = (k: number) => (k === 2 || k === 5 ? colors.thick : colors.line);

  return (
    <View style={{ width: size, height: boardFootprint(size) }}>
      <View
        style={[
          styles.shadow,
          {
            top: BASE_SHADOW,
            width: size,
            height: size,
            backgroundColor: colors.bgShadow,
            borderRadius: radius,
          },
        ]}
      />
      <View
        accessibilityLabel="Sudoku tahtası"
        style={[
          styles.board,
          {
            width: size,
            height: size,
            borderWidth: borderOuter,
            borderRadius: radius,
            borderColor: colors.thick,
            backgroundColor: colors.board,
          },
        ]}
      >
        {Array.from({ length: 9 }, (_, r) => (
          <Fragment key={r}>
            <View style={styles.row}>
              {Array.from({ length: 9 }, (_, c) => {
                const i = r * 9 + c;
                const v = visuals[i];
                return (
                  <Fragment key={c}>
                    <Cell
                      index={i}
                      size={cellSize}
                      value={v.value}
                      notes={v.notes}
                      given={v.given}
                      error={v.error}
                      highlight={v.highlight}
                      crossed={v.crossed}
                      markMask={v.markMask}
                      markKeep={v.markKeep}
                      markStrike={v.markStrike}
                      effectKind={effect?.cells.get(i)?.kind}
                      effectDelay={effect?.cells.get(i)?.delay}
                      effectKey={effect?.cells.has(i) ? effect.key : undefined}
                      colors={colors}
                      themeStyle={themeStyle}
                      onPress={onPress}
                    />
                    {c < 8 ? (
                      <View style={{ width: sep(c), backgroundColor: sepColor(c) }} />
                    ) : null}
                  </Fragment>
                );
              })}
            </View>
            {r < 8 ? <View style={{ height: sep(r), backgroundColor: sepColor(r) }} /> : null}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute', left: 0 },
  board: { overflow: 'hidden' },
  row: { flexDirection: 'row' },
});
