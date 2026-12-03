import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Palette, ThemeStyle } from '../theme/colors';
import { digitSize, fonts, givenFont, noteSize, userFont } from '../theme/typography';

/** 'hint': akıllı ipucunun desen hücreleri. */
export type Highlight = 'none' | 'peer' | 'same' | 'selected' | 'hint';

export interface CellProps {
  index: number;
  size: number;
  value: number;
  notes: number;
  given: boolean;
  error: boolean;
  highlight: Highlight;
  colors: Palette;
  themeStyle: ThemeStyle;
  onPress: (index: number) => void;
}

const NOTE_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function accessibilityLabel(
  index: number,
  value: number,
  notes: number,
  given: boolean,
  error: boolean,
) {
  const pos = `Satır ${Math.floor(index / 9) + 1}, sütun ${(index % 9) + 1}`;
  if (value) return `${pos}, ${value}${given ? ', verilen' : error ? ', hatalı' : ''}`;
  if (notes) {
    const list = NOTE_DIGITS.filter((d) => notes & (1 << d)).join(', ');
    return `${pos}, notlar: ${list}`;
  }
  return `${pos}, boş`;
}

function CellView({
  index,
  size,
  value,
  notes,
  given,
  error,
  highlight,
  colors,
  themeStyle,
  onPress,
}: CellProps) {
  const bg = error
    ? highlight === 'selected'
      ? colors.selected
      : colors.errorBg
    : highlight === 'selected'
      ? colors.selected
      : highlight === 'same' || highlight === 'hint'
        ? colors.same
        : highlight === 'peer'
          ? colors.peer
          : colors.board;

  const ink = error
    ? colors.error
    : highlight === 'selected'
      ? colors.selectedInk
      : given
        ? colors.ink
        : colors.user;

  return (
    <Pressable
      onPress={() => onPress(index)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel(index, value, notes, given, error)}
      accessibilityState={{ selected: highlight === 'selected' }}
      style={[styles.cell, { width: size, height: size, backgroundColor: bg }]}
    >
      {value ? (
        <Text
          allowFontScaling={false}
          style={{
            color: ink,
            fontSize: digitSize(size),
            fontFamily: given ? givenFont(themeStyle) : userFont(themeStyle),
            includeFontPadding: false,
          }}
        >
          {value}
        </Text>
      ) : notes ? (
        <View style={styles.notes}>
          {NOTE_DIGITS.map((d) => (
            <Text
              key={d}
              allowFontScaling={false}
              style={[
                styles.note,
                {
                  width: size / 3,
                  height: size / 3,
                  lineHeight: size / 3,
                  fontSize: noteSize(size),
                  color: highlight === 'selected' ? colors.selectedInk : colors.note,
                },
              ]}
            >
              {notes & (1 << d) ? d : ''}
            </Text>
          ))}
        </View>
      ) : null}
      {error ? (
        // Renk tek bilgi taşıyıcısı olmasın: hatalı hücrede alt çizgi (Bölüm 15).
        <View
          style={[
            styles.errorMark,
            { backgroundColor: colors.error, width: size * 0.4, bottom: size * 0.08 },
          ]}
        />
      ) : null}
    </Pressable>
  );
}

export const Cell = memo(CellView);

const styles = StyleSheet.create({
  cell: { alignItems: 'center', justifyContent: 'center' },
  notes: { flexDirection: 'row', flexWrap: 'wrap', width: '100%', height: '100%' },
  note: { textAlign: 'center', fontFamily: fonts.bold, includeFontPadding: false },
  errorMark: { position: 'absolute', height: 2, borderRadius: 1 },
});
