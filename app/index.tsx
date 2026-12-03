import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '../src/components/BottomSheet';
import { SheetButton } from '../src/components/SheetButton';
import type { Difficulty } from '../src/engine';
import { scheduleDaily } from '../src/store/dailyCache';
import { savedDaily, savedNormal, useGameStore } from '../src/store/gameStore';
import { schedulePregen } from '../src/store/pregen';
import { dailyStreakNow, useStatsStore } from '../src/store/statsStore';
import { useSettingsStore } from '../src/store/settingsStore';
import { useColors, useThemeStyle } from '../src/theme/colors';
import { fonts, givenFont, userFont } from '../src/theme/typography';
import { dailyDifficulty, localDateKey } from '../src/utils/daily';
import { DIFFICULTY_LABELS, formatTime } from '../src/utils/format';

const DIFFICULTIES: Difficulty[] = ['kolay', 'orta', 'zor', 'uzman'];

interface MenuButtonProps {
  label: string;
  sublabel?: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}

function MenuButton({ label, sublabel, onPress, primary, disabled }: MenuButtonProps) {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const face = primary ? colors.selected : colors.board;
  const ink = primary ? colors.selectedInk : colors.user;
  return (
    <View
      style={[
        styles.buttonBase,
        { backgroundColor: colors.bgShadow, borderRadius: radius, opacity: disabled ? 0.6 : 1 },
      ]}
    >
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={sublabel ? `${label}, ${sublabel}` : label}
        accessibilityState={{ disabled }}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: face,
            borderRadius: radius,
            transform: [{ translateY: pressed ? 3 : 0 }],
          },
        ]}
      >
        <Text style={[styles.buttonText, { color: ink }]}>{label}</Text>
        {sublabel ? (
          <Text style={[styles.buttonSub, { color: primary ? colors.selectedInk : colors.note }]}>
            {sublabel}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}

/** Başlığın altındaki küçük tahta illüstrasyonu (3×3 kutu). */
const ART = [5, 0, 0, 0, 0, 3, 0, 7, 0];

function BoardArt() {
  const colors = useColors();
  const style = useThemeStyle();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.art,
        {
          backgroundColor: colors.board,
          borderColor: colors.thick,
          borderWidth: style.borderOuter,
          borderRadius: style.radius / 1.5,
        },
      ]}
    >
      {ART.map((v, i) => (
        <View
          key={i}
          style={[
            styles.artCell,
            {
              backgroundColor: i === 4 ? colors.selected : colors.board,
              borderColor: colors.line,
              borderRightWidth: i % 3 < 2 ? 1 : 0,
              borderBottomWidth: i < 6 ? 1 : 0,
            },
          ]}
        >
          {v ? (
            <Text
              allowFontScaling={false}
              style={[
                styles.artDigit,
                {
                  color: i === 7 ? colors.user : colors.ink,
                  fontFamily: i === 7 ? userFont(style) : givenFont(style),
                },
              ]}
            >
              {v}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: string;
  label: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: pressed ? colors.bgShadow : 'transparent' },
      ]}
    >
      <Text allowFontScaling={false} style={styles.icon}>
        {icon}
      </Text>
      <Text style={[styles.iconLabel, { color: colors.onBg }]}>{label}</Text>
    </Pressable>
  );
}

/** Bölüm 8.1 — ana menü. */
export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const saved = useGameStore(savedNormal);
  const newGame = useGameStore((s) => s.newGame);
  const [pickerOpen, setPickerOpen] = useState(false);
  const symmetric = useSettingsStore((s) => s.symmetricPuzzles);

  // Bugünün tarihi: menüye dönüldüğünde ve uygulama öne geldiğinde yenilenir (gece yarısı).
  const [today, setToday] = useState(localDateKey);
  useFocusEffect(useCallback(() => setToday(localDateKey()), []));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') setToday(localDateKey());
    });
    return () => sub.remove();
  }, []);
  const dailyGame = useGameStore((s) => savedDaily(s, today));
  const daily = useStatsStore((s) => s.stats.daily);
  const solvedToday = daily.completedDates.includes(today);
  const streak = dailyStreakNow(daily, today);
  const dailySub = dailyGame
    ? `Devam et · ${formatTime(dailyGame.elapsedMs)}`
    : solvedToday
      ? `✓ Bugün çözüldü · Seri ${streak}`
      : `${DIFFICULTY_LABELS[dailyDifficulty(today)]}${streak ? ` · Seri ${streak}` : ''}`;

  // Bölüm 5.7: menü açılınca her zorluk için bir bulmaca arka planda hazırlanır.
  useEffect(() => schedulePregen(symmetric), [symmetric]);
  // Bölüm 13: bugünün bulmacası da arka planda hazırlanır (uzman gününde beklenmesin).
  useEffect(() => scheduleDaily(today), [today]);

  const openDaily = () => {
    useGameStore.getState().startDaily(today);
    router.push('/game');
  };

  const resume = () => {
    useGameStore.getState().resumeNormal();
    router.push('/game');
  };

  const start = (d: Difficulty) => {
    newGame(d);
    router.push('/game');
  };

  // Onay sorulmaz (Bölüm 8.1): kayıtlı oyun varsa yenisiyle değişir; istatistiğe işlenmez.
  const choose = (d: Difficulty) => {
    setPickerOpen(false);
    start(d);
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.bg,
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 12,
        },
      ]}
    >
      <View style={styles.hero}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.onBg }]}>
          Sudoku
        </Text>
        <BoardArt />
      </View>

      <View style={styles.buttons}>
        {saved ? (
          <MenuButton
            primary
            label="Devam et"
            sublabel={`${DIFFICULTY_LABELS[saved.difficulty]} · ${formatTime(saved.elapsedMs)}`}
            onPress={resume}
          />
        ) : null}
        <MenuButton label="Yeni oyun" onPress={() => setPickerOpen(true)} />
        <MenuButton label="Günlük bulmaca" sublabel={dailySub} onPress={openDaily} />
      </View>

      <View style={styles.footer}>
        <IconButton icon="📊" label="İstatistikler" onPress={() => router.push('/stats')} />
        <IconButton icon="⚙️" label="Ayarlar" onPress={() => router.push('/settings')} />
      </View>

      <BottomSheet visible={pickerOpen} onRequestClose={() => setPickerOpen(false)}>
        <Text accessibilityRole="header" style={[styles.sheetTitle, { color: colors.ink }]}>
          Zorluk seç
        </Text>
        <View style={styles.sheetButtons}>
          {DIFFICULTIES.map((id) => (
            <SheetButton key={id} label={DIFFICULTY_LABELS[id]} onPress={() => choose(id)} />
          ))}
        </View>
        <SheetButton label="Vazgeç" variant="secondary" onPress={() => setPickerOpen(false)} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'space-between' },
  hero: { alignItems: 'center', gap: 16, marginTop: 24 },
  title: { fontFamily: fonts.black, fontSize: 56 },
  art: { width: 96, height: 96, flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden' },
  artCell: { width: '33.333%', height: '33.333%', alignItems: 'center', justifyContent: 'center' },
  artDigit: { fontSize: 20, includeFontPadding: false },
  buttons: { width: 270, gap: 14 },
  buttonBase: { paddingBottom: 4 },
  button: { alignItems: 'center', paddingHorizontal: 24, paddingVertical: 14 },
  buttonText: { fontFamily: fonts.black, fontSize: 20 },
  buttonSub: { fontFamily: fonts.bold, fontSize: 13, marginTop: 2 },
  footer: { flexDirection: 'row', gap: 24 },
  iconButton: {
    minWidth: 96,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingHorizontal: 8,
  },
  icon: { fontSize: 26 },
  iconLabel: { fontFamily: fonts.bold, fontSize: 13, marginTop: 2 },
  sheetTitle: { fontFamily: fonts.black, fontSize: 22, textAlign: 'center' },
  sheetButtons: { gap: 10 },
});
