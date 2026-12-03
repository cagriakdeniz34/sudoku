import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '../src/components/ScreenHeader';
import { SheetButton } from '../src/components/SheetButton';
import type { Difficulty } from '../src/engine';
import {
  STAT_DIFFICULTIES,
  averageTime,
  dailyStreakNow,
  useStatsStore,
  winRate,
} from '../src/store/statsStore';
import { localDateKey } from '../src/utils/daily';
import { useColors, useThemeStyle } from '../src/theme/colors';
import { fonts } from '../src/theme/typography';
import { DIFFICULTY_LABELS, formatTime } from '../src/utils/format';
import { confirmAction } from '../src/utils/platform';

function Tile({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  const { radius } = useThemeStyle();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.tile, { backgroundColor: colors.board, borderRadius: radius }]}
    >
      <Text
        style={[styles.tileValue, { color: colors.ink }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text style={[styles.tileLabel, { color: colors.note }]}>{label}</Text>
    </View>
  );
}

/** Bölüm 8.4 ve 12 — zorluk sekmeli istatistikler. */
export default function StatsScreen() {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const insets = useSafeAreaInsets();
  const stats = useStatsStore((s) => s.stats);
  const reset = useStatsStore((s) => s.reset);
  const [tab, setTab] = useState<Difficulty>('kolay');
  const s = stats[tab];
  const rate = winRate(s);
  const avg = averageTime(s);
  const dash = '—';

  const tiles: [string, string][] = [
    ['Oynanan', String(s.played)],
    ['Kazanılan', String(s.won)],
    ['Kazanma oranı', rate === null ? dash : `%${rate}`],
    ['En iyi süre', s.bestTimeMs === null ? dash : formatTime(s.bestTimeMs)],
    ['Ortalama süre', avg === null ? dash : formatTime(avg)],
    ['Hatasız kazanma', String(s.noMistakeWins)],
    ['Mevcut seri', String(s.currentStreak)],
    ['En iyi seri', String(s.bestStreak)],
  ];

  const confirmReset = () =>
    confirmAction({
      title: 'İstatistikleri sıfırla',
      message: 'Tüm zorluklardaki istatistikler silinecek.',
      confirmText: 'Sıfırla',
      destructive: true,
      onConfirm: reset,
    });

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.bg,
          paddingTop: insets.top,
          paddingLeft: insets.left + 12,
          paddingRight: insets.right + 12,
        },
      ]}
    >
      <ScreenHeader title="İstatistikler" />
      <View
        accessibilityRole="tablist"
        style={[styles.tabs, { backgroundColor: colors.bgShadow, borderRadius: radius }]}
      >
        {STAT_DIFFICULTIES.map((d) => {
          const active = d === tab;
          return (
            <Pressable
              key={d}
              onPress={() => setTab(d)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[
                styles.tab,
                { borderRadius: radius - 3 },
                active && { backgroundColor: colors.board },
              ]}
            >
              <Text style={[styles.tabText, { color: active ? colors.user : colors.onBg }]}>
                {DIFFICULTY_LABELS[d]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid}>
          {tiles.map(([label, value]) => (
            <Tile key={label} label={label} value={value} />
          ))}
        </View>

        <View style={[styles.daily, { backgroundColor: colors.board, borderRadius: radius }]}>
          <Text style={[styles.dailyTitle, { color: colors.ink }]}>Günlük bulmaca serisi</Text>
          <Text style={[styles.dailyText, { color: colors.note }]}>
            Mevcut seri {dailyStreakNow(stats.daily, localDateKey())} · En iyi seri{' '}
            {stats.daily.bestStreak}
          </Text>
          <Text style={[styles.dailyText, { color: colors.note }]}>
            Toplam çözülen gün: {stats.daily.completedDates.length}
          </Text>
        </View>

        <SheetButton label="İstatistikleri sıfırla" variant="secondary" onPress={confirmReset} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  tabs: { flexDirection: 'row', padding: 3, marginTop: 4 },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: fonts.black, fontSize: 15 },
  content: { gap: 16, paddingTop: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 2,
  },
  tileValue: { fontFamily: fonts.black, fontSize: 24, fontVariant: ['tabular-nums'] },
  tileLabel: { fontFamily: fonts.bold, fontSize: 13 },
  daily: { padding: 16, gap: 4 },
  dailyTitle: { fontFamily: fonts.black, fontSize: 16 },
  dailyText: { fontFamily: fonts.bold, fontSize: 14 },
});
