import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { remainingCount, useGameStore } from '../store/gameStore';
import type { Palette, ThemeStyle } from '../theme/colors';
import { fonts, userFont } from '../theme/typography';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const GAP = 4;
export const PAD_HEIGHT = 60;

/** docs/TEMALAR.md Bölüm 4: hard = 4 px gölge, 3 px iner; soft = 2 px gölge, 1 px iner + kararır. */
const KEY_SHADOW = {
  hard: { depth: 4, press: 3, pressedOpacity: 1 },
  soft: { depth: 2, press: 1, pressedOpacity: 0.85 },
} as const;

interface Props {
  width: number;
  colors: Palette;
  themeStyle: ThemeStyle;
  hideCompletedDigits?: boolean;
}

export function NumberPad({ width, colors, themeStyle, hideCompletedDigits = true }: Props) {
  const game = useGameStore((s) => s.game);
  const pressKey = useGameStore((s) => s.pressKey);
  const noteMode = useGameStore((s) => s.noteMode);
  const lockMode = useGameStore((s) => s.lockMode);
  const lockedDigit = useGameStore((s) => (s.lockMode ? s.lockedDigit : null));

  const remaining = useMemo(
    () => (game ? DIGITS.map((d) => remainingCount(game, d)) : DIGITS.map(() => 9)),
    [game],
  );

  const keyWidth = (width - GAP * 8) / 9;
  const shadow = KEY_SHADOW[themeStyle.keyShadow];
  const radius = themeStyle.radius;

  return (
    <View style={[styles.row, { width }]}>
      {DIGITS.map((d, k) => {
        const left = remaining[k];
        const hidden = hideCompletedDigits && left === 0;
        // Kilitli sayının tuşu belirgin: dolu "seçili" zemin ve kalın çerçeve.
        const locked = lockedDigit === d;
        return (
          <Pressable
            key={d}
            disabled={hidden}
            onPress={() => pressKey(d)}
            accessibilityRole="button"
            accessibilityLabel={`${d}, ${left} tane kaldı${locked ? ', kilitli' : ''}`}
            accessibilityHint={
              lockMode
                ? `${d} sayısını kilitler; sonra hücrelere dokunarak yazılır`
                : noteMode
                  ? 'Seçili hücreye not olarak ekler veya kaldırır'
                  : undefined
            }
            accessibilityState={{ selected: locked, disabled: hidden }}
            accessibilityElementsHidden={hidden}
            importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
            style={{
              width: keyWidth,
              height: PAD_HEIGHT,
              borderRadius: radius,
              // Tuş gövdesinin altında kalan kısım düz gölge olarak görünür.
              backgroundColor: colors.bgShadow,
              opacity: hidden ? 0 : 1,
            }}
          >
            {({ pressed }) => (
              <View
                style={[
                  styles.key,
                  {
                    height: PAD_HEIGHT - shadow.depth,
                    borderRadius: radius,
                    backgroundColor: locked ? colors.selected : colors.board,
                    borderWidth: locked ? 2 : 0,
                    borderColor: colors.thick,
                    // Soft temada yarı saydam gövde, alttaki bgShadow ile hafifçe kararır.
                    opacity: pressed ? shadow.pressedOpacity : 1,
                    transform: [{ translateY: pressed ? shadow.press : 0 }],
                  },
                ]}
              >
                <Text
                  allowFontScaling={false}
                  style={[
                    styles.digit,
                    {
                      color: locked ? colors.selectedInk : noteMode ? colors.note : colors.user,
                      fontFamily: userFont(themeStyle),
                    },
                  ]}
                >
                  {d}
                </Text>
                <Text
                  allowFontScaling={false}
                  style={[styles.count, { color: locked ? colors.selectedInk : colors.note }]}
                >
                  {locked ? '🔒' : left}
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
  key: { alignItems: 'center', justifyContent: 'center' },
  digit: { fontSize: 28, includeFontPadding: false },
  count: { fontFamily: fonts.bold, fontSize: 11, includeFontPadding: false },
});
