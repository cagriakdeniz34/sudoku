import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { GameState } from '../store/gameStore';
import type { Palette } from '../theme/colors';
import { fonts } from '../theme/typography';
import { analysisFor } from '../utils/gameReplay';
import { TECHNIQUE_NAMES } from '../utils/hintText';
import { buildReport } from '../utils/insights';
import { ProgressChart } from './ProgressChart';

/**
 * Faz 10.3 — sonuç sayfasındaki "Analiz" bölümü: bulmacanın gerektirdiği teknikler, ilerleme
 * grafiği ve 2–3 içgörü cümlesi. Hamle kaydı olmayan (eski) oyunlarda gösterilmez.
 */
export function AnalysisSection({ game, colors }: { game: GameState; colors: Palette }) {
  const report = useMemo(() => buildReport(game, analysisFor(game.puzzle)), [game]);
  if (game.moves.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
        Analiz
      </Text>
      <Text style={[styles.label, { color: colors.note }]}>Bu bulmacanın gerektirdikleri</Text>
      <View style={styles.chips}>
        {report.chips.map((c) => (
          <Text
            key={c.technique}
            style={[styles.chip, { backgroundColor: colors.peer, color: colors.ink }]}
          >
            {TECHNIQUE_NAMES[c.technique]} ×{c.count}
          </Text>
        ))}
      </View>
      <ProgressChart replay={report.replay} stall={report.stall} colors={colors} />
      <View style={styles.insights}>
        {report.insights.map((s) => (
          <Text key={s} style={[styles.insight, { color: colors.ink }]}>
            • {s}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  title: { fontFamily: fonts.black, fontSize: 18 },
  label: { fontFamily: fonts.bold, fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    fontFamily: fonts.bold,
    fontSize: 13,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: 'hidden',
  },
  insights: { gap: 6 },
  insight: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21 },
});
