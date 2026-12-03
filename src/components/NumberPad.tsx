import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { remainingCount, useGameStore } from '../store/gameStore';
import type { Palette } from '../theme/colors';
import { fonts } from '../theme/typography';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const GAP = 4;
const KEY_SHADOW = 4;
export const PAD_HEIGHT = 60;

interface Props {
  width: number;
  colors: Palette;
  hideCompletedDigits?: boolean;
}

export function NumberPad({ width, colors, hideCompletedDigits = true }: Props) {
  const game = useGameStore((s) => s.game);
  const input = useGameStore((s) => s.input);
  const noteMode = useGameStore((s) => s.noteMode);

  const remaining = useMemo(
    () => (game ? DIGITS.map((d) => remainingCount(game, d)) : DIGITS.map(() => 9)),
    [game],
  );

  const keyWidth = (width - GAP * 8) / 9;

  return (
    <View style={[styles.row, { width }]}>
      {DIGITS.map((d, k) => {
        const left = remaining[k];
        const hidden = hideCompletedDigits && left === 0;
        return (
          <Pressable
            key={d}
            disabled={hidden}
            onPress={() => input(d)}
            accessibilityRole="button"
            accessibilityLabel={`${d}, ${left} tane kaldı`}
            accessibilityElementsHidden={hidden}
            importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
            style={[
              styles.keyBase,
              {
                width: keyWidth,
                height: PAD_HEIGHT,
                backgroundColor: colors.bgShadow,
                opacity: hidden ? 0 : 1,
              },
            ]}
          >
            {({ pressed }) => (
              <View
                style={[
                  styles.key,
                  {
                    height: PAD_HEIGHT - KEY_SHADOW,
                    backgroundColor: colors.board,
                    transform: [{ translateY: pressed ? 3 : 0 }],
                  },
                ]}
              >
                <Text
                  allowFontScaling={false}
                  style={[styles.digit, { color: noteMode ? colors.note : colors.user }]}
                >
                  {d}
                </Text>
                <Text allowFontScaling={false} style={[styles.count, { color: colors.note }]}>
                  {left}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  keyBase: { borderRadius: 12 },
  key: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  digit: { fontFamily: fonts.bold, fontSize: 28, includeFontPadding: false },
  count: { fontFamily: fonts.bold, fontSize: 11, includeFontPadding: false },
});
