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
  const input = useGameStore((s) => s.input);
  const noteMode = useGameStore((s) => s.noteMode);

  const remaining = useMemo(
    () => (game ? DIGITS.map((d) => remainingCount(game, d)) : DIGITS.map(() => 9)),
    [game],
  );

  return (
    <DigitKeys
      width={width}
      colors={colors}
      themeStyle={themeStyle}
      onPress={input}
      faint={noteMode}
      sub={(d) => String(remaining[d - 1])}
      hidden={(d) => hideCompletedDigits && remaining[d - 1] === 0}
      label={(d) => `${d}, ${remaining[d - 1]} tane kaldı`}
      hint={noteMode ? 'Seçili hücreye not olarak ekler veya kaldırır' : undefined}
    />
  );
}

interface KeysProps {
  width: number;
  colors: Palette;
  themeStyle: ThemeStyle;
  onPress: (d: number) => void;
  /** Rakamlar soluk (not modu) gösterilsin mi. */
  faint?: boolean;
  /** Rakamın altındaki küçük yazı. */
  sub?: (d: number) => string;
  hidden?: (d: number) => boolean;
  label?: (d: number) => string;
  hint?: string;
}

/** 1–9 tuş sırası (oyun tuş takımı ve akademi alıştırmaları ortak kullanır). */
export function DigitKeys({
  width,
  colors,
  themeStyle,
  onPress,
  faint = false,
  sub,
  hidden: isHidden,
  label,
  hint,
}: KeysProps) {
  const keyWidth = (width - GAP * 8) / 9;
  const shadow = KEY_SHADOW[themeStyle.keyShadow];
  const radius = themeStyle.radius;

  return (
    <View style={[styles.row, { width }]}>
      {DIGITS.map((d) => {
        const hidden = isHidden?.(d) ?? false;
        return (
          <Pressable
            key={d}
            disabled={hidden}
            onPress={() => onPress(d)}
            accessibilityRole="button"
            accessibilityLabel={label ? label(d) : String(d)}
            accessibilityHint={hint}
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
                    backgroundColor: colors.board,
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
                      color: faint ? colors.note : colors.user,
                      fontFamily: userFont(themeStyle),
                    },
                  ]}
                >
                  {d}
                </Text>
                {sub ? (
                  <Text allowFontScaling={false} style={[styles.count, { color: colors.note }]}>
                    {sub(d)}
                  </Text>
                ) : null}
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
