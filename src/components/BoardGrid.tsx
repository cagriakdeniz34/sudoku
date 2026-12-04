import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CellVisual } from '../academy/visual';
import type { Palette, ThemeStyle } from '../theme/colors';
import type { BoardEffect } from '../utils/feedback';
import { Cell } from './Cell';

const THIN = 1;
export const BASE_SHADOW = 12;

/** Tahtanın kaplayacağı toplam yükseklik (taban gölgesi dahil). */
export const boardFootprint = (size: number): number => size + BASE_SHADOW;

interface Props {
  size: number;
  colors: Palette;
  themeStyle: ThemeStyle;
  cells: CellVisual[];
  onPress: (i: number) => void;
  /** Animasyon olayı (yalnızca oyun tahtası). */
  effect?: (BoardEffect & { key: number }) | null;
  accessibilityLabel?: string;
}

/**
 * Tahtanın çizimi (oyun tahtası ve akademi tahtası ortak kullanır). Hangi hücrenin nasıl
 * görüneceği dışarıdan (cells) gelir; bu bileşen yalnızca çizer.
 */
export function BoardGrid({
  size,
  colors,
  themeStyle,
  cells,
  onPress,
  effect = null,
  accessibilityLabel = 'Sudoku tahtası',
}: Props) {
  const { radius, borderOuter, borderBox } = themeStyle;
  const cellSize = (size - borderOuter * 2 - THIN * 6 - borderBox * 2) / 9;
  const sep = (k: number) => (k === 2 || k === 5 ? borderBox : THIN);
  const sepColor = (k: number) => (k === 2 || k === 5 ? colors.thick : colors.line);
  if (cells.length !== 81) return null;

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
        accessibilityLabel={accessibilityLabel}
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
                const v = cells[i];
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
