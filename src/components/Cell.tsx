import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { Palette, ThemeStyle } from '../theme/colors';
import { digitSize, fonts, givenFont, noteSize, userFont } from '../theme/typography';
import type { EffectKind } from '../utils/feedback';

/**
 * Hücre vurgusu. İpucu türleri: 'hint' desen hücresi, 'hintTarget' rakamın yazılacağı hücre,
 * 'blocker' hedef rakamı başka hücrelere sokmayan dolu hücre.
 */
export type Highlight = 'none' | 'peer' | 'same' | 'selected' | 'hint' | 'hintTarget' | 'blocker';

export interface CellProps {
  index: number;
  size: number;
  value: number;
  notes: number;
  given: boolean;
  error: boolean;
  highlight: Highlight;
  /** İpucu: rakam bu hücreye gelemez (✕). */
  crossed?: boolean;
  /** İpucu aday katmanı: gösterilecek adaylar (0 = oyuncunun notları gösterilir). */
  markMask?: number;
  /** İpucu: tekniği oluşturan (vurgulu) adaylar. */
  markKeep?: number;
  /** İpucu: silinecek (üstü çizili) adaylar. */
  markStrike?: number;
  /** Animasyon (Bölüm 9.4): tür, başlama gecikmesi ve her yeni olayda değişen anahtar. */
  effectKind?: EffectKind;
  effectDelay?: number;
  effectKey?: number;
  colors: Palette;
  themeStyle: ThemeStyle;
  onPress: (index: number) => void;
}

/** Bölüm 9.4 süreleri. */
const POP_MS = 250;
const SHAKE_MS = 200;
const FLASH_MS = 380;

const NOTE_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const HINT_ROLE: Partial<Record<Highlight, string>> = {
  hintTarget: 'ipucu hedefi',
  blocker: 'engelleyen',
};

function accessibilityLabel(
  index: number,
  value: number,
  notes: number,
  given: boolean,
  error: boolean,
  highlight: Highlight,
  crossed: boolean,
  markStrike: number,
) {
  const pos = `Satır ${Math.floor(index / 9) + 1}, sütun ${(index % 9) + 1}`;
  let label: string;
  if (value) label = `${pos}, ${value}${given ? ', verilen' : error ? ', hatalı' : ''}`;
  else if (notes) {
    const list = NOTE_DIGITS.filter((d) => notes & (1 << d)).join(', ');
    label = `${pos}, notlar: ${list}`;
  } else label = `${pos}, boş`;
  const extra: string[] = [];
  if (HINT_ROLE[highlight]) extra.push(HINT_ROLE[highlight]!);
  if (crossed) extra.push('ipucu rakamı buraya gelemez');
  if (markStrike) {
    extra.push(`silinecek adaylar: ${NOTE_DIGITS.filter((d) => markStrike & (1 << d)).join(', ')}`);
  }
  return extra.length ? `${label}, ${extra.join(', ')}` : label;
}

function background(highlight: Highlight, error: boolean, colors: Palette): string {
  switch (highlight) {
    case 'hintTarget':
      return colors.hintTarget;
    case 'blocker':
      return colors.hintBlocker;
    case 'selected':
      return colors.selected;
    case 'same':
    case 'hint':
      return error ? colors.errorBg : colors.same;
    case 'peer':
      return error ? colors.errorBg : colors.peer;
    default:
      return error ? colors.errorBg : colors.board;
  }
}

function CellView({
  index,
  size,
  value,
  notes,
  given,
  error,
  highlight,
  crossed = false,
  markMask = 0,
  markKeep = 0,
  markStrike = 0,
  effectKind,
  effectDelay = 0,
  effectKey,
  colors,
  themeStyle,
  onPress,
}: CellProps) {
  const bg = background(highlight, error, colors);

  // Animasyonlar UI iş parçacığında çalışır (reanimated); hücre yeniden çizilmez.
  const scale = useSharedValue(1);
  const shift = useSharedValue(0);
  const glow = useSharedValue(0);
  useEffect(() => {
    if (effectKey === undefined || !effectKind) return;
    const d = effectDelay;
    if (effectKind === 'pop' || effectKind === 'wave') {
      const peak = effectKind === 'pop' ? 1.18 : 1.12;
      scale.value = withDelay(
        d,
        withSequence(
          withTiming(peak, { duration: POP_MS * 0.45 }),
          withTiming(1, { duration: POP_MS * 0.55 }),
        ),
      );
    }
    if (effectKind === 'flash' || effectKind === 'wave') {
      glow.value = withDelay(
        d,
        withSequence(
          withTiming(0.75, { duration: FLASH_MS * 0.3 }),
          withTiming(0, { duration: FLASH_MS * 0.7 }),
        ),
      );
    }
    if (effectKind === 'shake') {
      const a = Math.max(3, size * 0.12);
      const step = SHAKE_MS / 6;
      shift.value = withDelay(
        d,
        withSequence(
          withTiming(-a, { duration: step }),
          withTiming(a, { duration: step }),
          withTiming(-a * 0.7, { duration: step }),
          withTiming(a * 0.7, { duration: step }),
          withTiming(-a * 0.3, { duration: step }),
          withTiming(0, { duration: step }),
        ),
      );
    }
  }, [effectKey, effectKind, effectDelay, size, scale, shift, glow]);
  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shift.value }, { scale: scale.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));

  const ink = error
    ? colors.error
    : highlight === 'selected'
      ? colors.selectedInk
      : given
        ? colors.ink
        : colors.user;

  // İpucu aday katmanı varsa oyuncunun notları yerine o gösterilir.
  const shownNotes = markMask || notes;
  const noteInk = highlight === 'selected' ? colors.selectedInk : colors.note;

  return (
    <Pressable
      onPress={() => onPress(index)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel(
        index,
        value,
        notes,
        given,
        error,
        highlight,
        crossed,
        markStrike,
      )}
      accessibilityState={{ selected: highlight === 'selected' || highlight === 'hintTarget' }}
      style={[styles.cell, { width: size, height: size, backgroundColor: bg }]}
    >
      {effectKey !== undefined ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.selected }, glowStyle]}
        />
      ) : null}
      <Animated.View style={[styles.content, contentStyle]}>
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
        ) : shownNotes ? (
          <View style={styles.notes}>
            {NOTE_DIGITS.map((d) => {
              const on = (shownNotes & (1 << d)) !== 0;
              const keep = markMask !== 0 && (markKeep & (1 << d)) !== 0;
              const strike = markMask !== 0 && (markStrike & (1 << d)) !== 0;
              return (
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
                      color: strike ? colors.hintStrike : keep ? colors.hintKeep : noteInk,
                    },
                    keep && styles.noteKeep,
                    strike && styles.noteStrike,
                  ]}
                >
                  {on ? d : ''}
                </Text>
              );
            })}
          </View>
        ) : null}
        {crossed && !value ? (
          // Rakamın gelemeyeceği hücre: not varsa köşede küçük, yoksa ortada ✕.
          <Text
            allowFontScaling={false}
            style={[
              shownNotes ? styles.crossCorner : styles.crossCenter,
              {
                color: colors.hintCross,
                fontSize: shownNotes ? size * 0.26 : size * 0.42,
                lineHeight: shownNotes ? size * 0.3 : size * 0.5,
              },
            ]}
          >
            ✕
          </Text>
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
      </Animated.View>
    </Pressable>
  );
}

export const Cell = memo(CellView);

const styles = StyleSheet.create({
  cell: { alignItems: 'center', justifyContent: 'center' },
  content: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notes: { flexDirection: 'row', flexWrap: 'wrap', width: '100%', height: '100%' },
  note: { textAlign: 'center', fontFamily: fonts.bold, includeFontPadding: false },
  noteKeep: { fontFamily: fonts.black },
  noteStrike: { textDecorationLine: 'line-through' },
  crossCenter: { fontFamily: fonts.black, includeFontPadding: false },
  crossCorner: {
    position: 'absolute',
    top: 0,
    right: 1,
    fontFamily: fonts.black,
    includeFontPadding: false,
  },
  errorMark: { position: 'absolute', height: 2, borderRadius: 1 },
});
