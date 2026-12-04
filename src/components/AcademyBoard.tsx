import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AcademyPosition } from '../academy/data';
import { buildVisuals, type Overlay } from '../academy/visual';
import { useColors, useThemeStyle } from '../theme/colors';
import { frameWidth } from '../utils/platform';
import { BASE_SHADOW, BoardGrid } from './BoardGrid';

/** Tahta hiçbir zaman bundan küçük olmaz. */
const MIN_BOARD = 220;

/**
 * Akademi ekranlarında tahta boyutu: genişliğin ~%94'ü; ekranın geri kalanı (başlık, metin,
 * tuşlar) için `reserved` piksel bırakılır.
 */
export function useAcademyBoardSize(reserved: number): number {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const w = frameWidth(width) - insets.left - insets.right - 24;
  const h = height - insets.top - insets.bottom - reserved - BASE_SHADOW;
  return Math.floor(Math.max(MIN_BOARD, Math.min(w * 0.97, h)));
}

interface Props {
  position: AcademyPosition;
  overlay: Overlay;
  size: number;
  onPress?: (cell: number) => void;
}

/** Ders örneği ve alıştırma tahtası: konum + katman (vurgular, ✕, vurgulu/çizili adaylar). */
export function AcademyBoard({ position, overlay, size, onPress }: Props) {
  const colors = useColors();
  const themeStyle = useThemeStyle();
  const cells = useMemo(
    () => buildVisuals(position.values, position.cand, overlay),
    [position, overlay],
  );
  return (
    <BoardGrid
      size={size}
      colors={colors}
      themeStyle={themeStyle}
      cells={cells}
      onPress={onPress ?? noop}
      accessibilityLabel="Alıştırma tahtası"
    />
  );
}

const noop = () => {};
