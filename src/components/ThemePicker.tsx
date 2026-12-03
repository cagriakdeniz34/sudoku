import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSettingsStore } from '../store/settingsStore';
import { getPalette, useColors, useIsDark, type Palette, type ThemeStyle } from '../theme/colors';
import { THEMES, THEME_ORDER, type Appearance, type ThemeId } from '../theme/palettes';
import { fonts, givenFont, userFont } from '../theme/typography';

const APPEARANCES: { id: Appearance; label: string }[] = [
  { id: 'sistem', label: 'Sistem' },
  { id: 'acik', label: 'Açık' },
  { id: 'koyu', label: 'Koyu' },
];

/** Mini 3×3 önizleme: bir verilen rakam, bir oyuncu rakamı, bir seçili hücre. */
const PREVIEW: { value: number; kind: 'given' | 'user' | 'selected' | 'empty' }[] = [
  { value: 5, kind: 'given' },
  { value: 0, kind: 'empty' },
  { value: 0, kind: 'empty' },
  { value: 0, kind: 'empty' },
  { value: 0, kind: 'selected' },
  { value: 0, kind: 'empty' },
  { value: 0, kind: 'empty' },
  { value: 0, kind: 'empty' },
  { value: 7, kind: 'user' },
];

function MiniBoard({ p, style }: { p: Palette; style: ThemeStyle }) {
  return (
    <View
      style={[
        styles.mini,
        {
          backgroundColor: p.board,
          borderColor: p.thick,
          borderWidth: style.borderOuter,
          borderRadius: style.radius / 2,
        },
      ]}
    >
      {PREVIEW.map((c, i) => (
        <View
          key={i}
          style={[
            styles.miniCell,
            {
              backgroundColor: c.kind === 'selected' ? p.selected : p.board,
              borderColor: p.line,
              borderRightWidth: i % 3 < 2 ? 1 : 0,
              borderBottomWidth: i < 6 ? 1 : 0,
            },
          ]}
        >
          {c.value ? (
            <Text
              allowFontScaling={false}
              style={[
                styles.miniDigit,
                {
                  color: c.kind === 'given' ? p.ink : p.user,
                  fontFamily: c.kind === 'given' ? givenFont(style) : userFont(style),
                },
              ]}
            >
              {c.value}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** Tema ve görünüm seçici (docs/TEMALAR.md Bölüm 6). Faz 4'te Ayarlar ekranına taşınacak. */
export function ThemePicker() {
  const colors = useColors();
  const dark = useIsDark();
  const themeId = useSettingsStore((s) => s.themeId);
  const appearance = useSettingsStore((s) => s.appearance);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setAppearance = useSettingsStore((s) => s.setAppearance);

  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: colors.ink }]}>Tema</Text>
      <View style={styles.cards}>
        {THEME_ORDER.map((id: ThemeId) => {
          const t = THEMES[id];
          const p = getPalette(id, dark);
          const active = id === themeId;
          return (
            <Pressable
              key={id}
              onPress={() => setTheme(id)}
              accessibilityRole="radio"
              accessibilityLabel={t.name}
              accessibilityState={{ checked: active }}
              style={[
                styles.card,
                {
                  backgroundColor: p.bg,
                  borderColor: active ? colors.selected : 'transparent',
                },
              ]}
            >
              <MiniBoard p={p} style={t.style} />
              <Text
                allowFontScaling={false}
                numberOfLines={2}
                style={[styles.cardName, { color: p.onBg }]}
              >
                {t.name}
              </Text>
              {active ? (
                <View style={[styles.check, { backgroundColor: colors.selected }]}>
                  <Text style={[styles.checkMark, { color: colors.selectedInk }]}>✓</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.heading, { color: colors.ink }]}>Görünüm</Text>
      <View
        accessibilityRole="radiogroup"
        style={[styles.segments, { backgroundColor: colors.peer, borderColor: colors.line }]}
      >
        {APPEARANCES.map((a) => {
          const active = a.id === appearance;
          return (
            <Pressable
              key={a.id}
              onPress={() => setAppearance(a.id)}
              accessibilityRole="radio"
              accessibilityLabel={a.label}
              accessibilityState={{ checked: active }}
              style={[styles.segment, active && { backgroundColor: colors.selected }]}
            >
              <Text
                style={[styles.segmentText, { color: active ? colors.selectedInk : colors.ink }]}
              >
                {a.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  heading: { fontFamily: fonts.black, fontSize: 18 },
  cards: { flexDirection: 'row', gap: 8 },
  card: {
    flex: 1,
    alignItems: 'center',
    padding: 8,
    gap: 6,
    borderRadius: 14,
    borderWidth: 2,
  },
  mini: {
    width: '100%',
    aspectRatio: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    overflow: 'hidden',
  },
  miniCell: { width: '33.333%', height: '33.333%', alignItems: 'center', justifyContent: 'center' },
  miniDigit: { fontSize: 13, includeFontPadding: false },
  cardName: { fontFamily: fonts.bold, fontSize: 11, textAlign: 'center' },
  check: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { fontFamily: fonts.black, fontSize: 12 },
  segments: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, padding: 3 },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9 },
  segmentText: { fontFamily: fonts.bold, fontSize: 15 },
});
