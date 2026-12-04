import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '../src/components/ScreenHeader';
import { SheetButton } from '../src/components/SheetButton';
import type { Difficulty, Technique } from '../src/engine';
import {
  STAT_DIFFICULTIES,
  averageTime,
  dailyStreakNow,
  useStatsStore,
  winRate,
  type Stats,
} from '../src/store/statsStore';
import {
  ALL_TECHNIQUES,
  MIN_SEEN,
  successRate,
  useSkillStore,
  weakTechnique,
} from '../src/store/skillStore';
import { OUTCOME_TEXT, resultLine } from '../src/utils/duel';
import { TECHNIQUE_NAMES } from '../src/utils/hintText';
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

type Tab = Difficulty | 'duello' | 'teknik';
const TABS: { id: Tab; label: string }[] = [
  ...STAT_DIFFICULTIES.map((d) => ({ id: d as Tab, label: DIFFICULTY_LABELS[d] })),
  { id: 'duello', label: 'Düellolar' },
  { id: 'teknik', label: 'Teknikler' },
];

/**
 * Faz 10.4 — teknik başına başarı yüzdesi ve ortalama süre; zayıf teknik vurgulu.
 * Faz 11.5: zayıf tekniğin yanındaki "Alıştır" doğrudan akademideki alıştırmasına gider.
 */
const practice = (t: Technique) =>
  router.push({ pathname: '/academy/practice/[technique]', params: { technique: t } });

function TechniquesPanel() {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const skills = useSkillStore((s) => s.skills);
  const weak = weakTechnique(skills);
  const seen = ALL_TECHNIQUES.filter((t) => skills[t]);
  const card = [styles.daily, { backgroundColor: colors.board, borderRadius: radius }];
  return (
    <>
      <View style={card}>
        <Text accessibilityRole="header" style={[styles.dailyTitle, { color: colors.ink }]}>
          Zayıf teknik
        </Text>
        <Text style={[styles.dailyText, { color: colors.note }]}>
          {weak
            ? `${TECHNIQUE_NAMES[weak]}: hata, ipucu ve süre birlikte bakıldığında en çok zorlandığın teknik.`
            : `Henüz yeterli veri yok. Teknikler en az ${MIN_SEEN} kez görüldükçe burada karşılaştırılır.`}
        </Text>
        {weak ? (
          <View style={styles.practice}>
            <SheetButton
              label={`Alıştır: ${TECHNIQUE_NAMES[weak]}`}
              onPress={() => practice(weak)}
            />
          </View>
        ) : null}
      </View>

      <View style={card}>
        <Text accessibilityRole="header" style={[styles.dailyTitle, { color: colors.ink }]}>
          Teknikler
        </Text>
        {seen.length === 0 ? (
          <Text style={[styles.dailyText, { color: colors.note }]}>
            Bir oyun bitirince burada her tekniğin başarı oranı görünür.
          </Text>
        ) : (
          seen.map((t) => {
            const k = skills[t]!;
            const rate = successRate(k);
            const isWeak = t === weak;
            const time = k.sureSayi ? formatTime(k.ortSure) : '—';
            return (
              <View
                key={t}
                accessible
                accessibilityLabel={`${TECHNIQUE_NAMES[t]}: yüzde ${rate} başarı, ortalama ${time}, ${k.gorulen} hücre${isWeak ? ', zayıf teknik' : ''}`}
                style={[
                  styles.listRow,
                  { borderColor: colors.line },
                  isWeak && { backgroundColor: colors.peer, paddingHorizontal: 8, borderRadius: 8 },
                ]}
              >
                <View style={styles.listHead}>
                  <Text style={[styles.listTitle, { color: colors.ink }]}>
                    {isWeak ? '⚠️ ' : ''}
                    {TECHNIQUE_NAMES[t]}
                  </Text>
                  <Text style={[styles.dailyText, { color: colors.note }]}>
                    %{rate} · {time}
                  </Text>
                </View>
                <View style={[styles.bar, { backgroundColor: colors.bgShadow }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${rate}%`,
                        backgroundColor: colors.user,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.small, { color: colors.note }]}>{k.gorulen} hücre</Text>
              </View>
            );
          })
        )}
      </View>

      <Text style={[styles.footnote, { color: colors.onBg }]}>
        Başarı: ipucusuz ve hatasız çözülen hücrelerin payı. Süre: o hücreyi yerleştirmeden önceki
        ortalama bekleme. Hangi hücrenin hangi tekniği gerektirdiği yaklaşık hesaplanır; bulmacanın
        başka bir sırayla çözülmesi mümkündür.
      </Text>
    </>
  );
}

/** Faz 9.7 — düello geçmişi ve haftalık turnuva sonuçları. */
function DuelsPanel({ stats }: { stats: Stats }) {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const { duels, weekly } = stats;
  const card = [styles.daily, { backgroundColor: colors.board, borderRadius: radius }];
  return (
    <>
      <View style={styles.grid}>
        <Tile label="Kazanılan" value={String(duels.won)} />
        <Tile label="Kaybedilen" value={String(duels.lost)} />
        <Tile label="Berabere" value={String(duels.drawn)} />
        <Tile label="Toplam" value={String(duels.won + duels.lost + duels.drawn)} />
      </View>

      <View style={card}>
        <Text accessibilityRole="header" style={[styles.dailyTitle, { color: colors.ink }]}>
          Son düellolar
        </Text>
        {duels.recent.length === 0 ? (
          <Text style={[styles.dailyText, { color: colors.note }]}>
            Henüz düello yok. Kodlu bir bulmacayı çözünce sonuç sayfasından arkadaşını davet et.
          </Text>
        ) : (
          duels.recent.map((d) => (
            <View
              key={d.id}
              accessible
              accessibilityLabel={`${DIFFICULTY_LABELS[d.difficulty]}, kod ${d.code}. Sen: ${
                d.won ? resultLine(d.me) : 'hata hakkı doldu'
              }. ${d.opponent ?? 'Rakip'}: ${resultLine(d.them)}. ${OUTCOME_TEXT[d.outcome]}`}
              style={[styles.listRow, { borderColor: colors.line }]}
            >
              <View style={styles.listHead}>
                <Text style={[styles.listTitle, { color: colors.ink }]}>
                  {DIFFICULTY_LABELS[d.difficulty]} · {d.code}
                </Text>
                <Text
                  style={[
                    styles.chip,
                    {
                      backgroundColor: d.outcome === 'kazandin' ? colors.selected : colors.peer,
                      color: d.outcome === 'kazandin' ? colors.selectedInk : colors.ink,
                    },
                  ]}
                >
                  {OUTCOME_TEXT[d.outcome]}
                </Text>
              </View>
              <Text style={[styles.dailyText, { color: colors.note }]}>
                Sen: {d.won ? formatTime(d.me.timeMs) : 'hata hakkı doldu'} ·{' '}
                {d.opponent ?? 'Rakip'}: {formatTime(d.them.timeMs)}
              </Text>
            </View>
          ))
        )}
      </View>

      <View style={card}>
        <Text accessibilityRole="header" style={[styles.dailyTitle, { color: colors.ink }]}>
          Haftalık turnuva
        </Text>
        {weekly.length === 0 ? (
          <Text style={[styles.dailyText, { color: colors.note }]}>Henüz deneme yok.</Text>
        ) : (
          weekly.map((w) => (
            <Text key={w.week} style={[styles.dailyText, { color: colors.note }]}>
              {w.week} · {w.best ? `En iyi ${resultLine(w.best)}` : 'Çözülmedi'} · {w.attempts}{' '}
              deneme
            </Text>
          ))
        )}
      </View>

      <Text style={[styles.footnote, { color: colors.onBg }]}>
        Kodlu, düello ve haftalık oyunlar zorluk istatistiklerine girmez. Düello sonuçları
        bağlantıdaki bilgiye dayanır; bu bir arkadaş oyunu, hile denetimi yok.
      </Text>
    </>
  );
}

/** Bölüm 8.4, 12 ve Faz 9.7 — zorluk sekmeli istatistikler ve düellolar. */
export default function StatsScreen() {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const insets = useSafeAreaInsets();
  const stats = useStatsStore((s) => s.stats);
  const reset = useStatsStore((s) => s.reset);
  const [tab, setTab] = useState<Tab>('kolay');
  const s = stats[tab === 'duello' || tab === 'teknik' ? 'kolay' : tab];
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
      message:
        'Tüm zorluklardaki istatistikler, günlük seri, düello geçmişi, haftalık sonuçlar ve teknik profili silinecek.',
      confirmText: 'Sıfırla',
      destructive: true,
      onConfirm: () => {
        reset();
        useSkillStore.getState().reset();
      },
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
        {TABS.map(({ id, label }) => {
          const active = id === tab;
          return (
            <Pressable
              key={id}
              onPress={() => setTab(id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[
                styles.tab,
                { borderRadius: radius - 3 },
                active && { backgroundColor: colors.board },
              ]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.tabText, { color: active ? colors.user : colors.onBg }]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {tab === 'duello' ? (
          <DuelsPanel stats={stats} />
        ) : tab === 'teknik' ? (
          <TechniquesPanel />
        ) : (
          <View style={styles.grid}>
            {tiles.map(([label, value]) => (
              <Tile key={label} label={label} value={value} />
            ))}
          </View>
        )}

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
  tab: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  tabText: { fontFamily: fonts.black, fontSize: 14 },
  listRow: { paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, gap: 2 },
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  listTitle: { fontFamily: fonts.black, fontSize: 15, flexShrink: 1 },
  chip: {
    fontFamily: fonts.black,
    fontSize: 13,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: 'hidden',
  },
  footnote: { fontFamily: fonts.bold, fontSize: 13, textAlign: 'center', paddingHorizontal: 8 },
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
  small: { fontFamily: fonts.bold, fontSize: 12 },
  practice: { marginTop: 8 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
});
