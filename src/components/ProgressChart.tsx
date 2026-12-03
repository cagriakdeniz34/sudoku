import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import type { Palette } from '../theme/colors';
import { fonts } from '../theme/typography';
import { formatTime } from '../utils/format';
import type { Replay, Stall } from '../utils/gameReplay';
import { chartGeometry } from '../utils/progressChart';

const HEIGHT = 84;
const STROKE = 2.5;

interface Props {
  replay: Replay;
  stall: Stall | null;
  colors: Palette;
}

/**
 * Zaman ekseninde doğru yerleşen hücre sayısı (Faz 10.3). Uzun düz bölgeler takılma
 * anlarıdır; en uzunu işaretlenir. Çizim react-native-svg ile.
 */
export function ProgressChart({ replay, stall, colors }: Props) {
  const [width, setWidth] = useState(0);
  const g = width
    ? chartGeometry(replay.series, replay.total, replay.empties, width, HEIGHT, STROKE, stall)
    : null;
  const done = replay.series[replay.series.length - 1].count;
  const label =
    `İlerleme grafiği: ${replay.empties} hücreden ${done} tanesi ${formatTime(replay.total)} içinde doğru yerleşti.` +
    (stall
      ? ` En uzun duraksama ${formatTime(stall.from)} ile ${formatTime(stall.to)} arası.`
      : '');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.wrap}>
      <View
        style={[styles.plot, { borderColor: colors.line }]}
        onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}
      >
        {g ? (
          <Svg width={width} height={HEIGHT}>
            {g.stall ? (
              <Rect
                x={g.stall.x}
                y={0}
                width={g.stall.w}
                height={HEIGHT}
                fill={colors.same}
                opacity={0.55}
              />
            ) : null}
            <Path
              d={g.path}
              stroke={colors.user}
              strokeWidth={STROKE}
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
        ) : null}
      </View>
      <View style={styles.axis}>
        <Text style={[styles.tick, { color: colors.note }]}>0:00</Text>
        {stall ? (
          <Text style={[styles.tick, { color: colors.note }]} numberOfLines={1}>
            En uzun duraksama {formatTime(stall.from)}–{formatTime(stall.to)}
          </Text>
        ) : null}
        <Text style={[styles.tick, { color: colors.note }]}>{formatTime(replay.total)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  plot: { height: HEIGHT, borderLeftWidth: 1, borderBottomWidth: 1, overflow: 'hidden' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  tick: { fontFamily: fonts.bold, fontSize: 12, fontVariant: ['tabular-nums'], flexShrink: 1 },
});
