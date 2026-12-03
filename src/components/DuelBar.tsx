import { StyleSheet, Text, View } from 'react-native';

import { useGameStore } from '../store/gameStore';
import type { Palette } from '../theme/colors';
import { fonts } from '../theme/typography';
import { seconds } from '../utils/duel';
import { formatTime } from '../utils/format';
import { useLiveElapsed } from './GameHeader';

export const DUEL_BAR_HEIGHT = 30;

/**
 * Düello bağlantısıyla açılan oyunda rakip satırı (Faz 9.5): "Rakip: Çağrı · 4:12".
 * Süre rakibinkini geçince yazı hata rengine döner.
 */
export function DuelBar({ colors }: { colors: Palette }) {
  const duel = useGameStore((s) => s.game?.duel);
  const elapsed = useLiveElapsed(false);
  if (!duel) return null;
  const passed = seconds(elapsed) > seconds(duel.timeMs);
  const who = duel.name ?? 'Rakip';
  const time = formatTime(duel.timeMs);
  return (
    <View
      accessible
      accessibilityLabel={`Rakip ${who}, süresi ${time}${passed ? ', süreni geçti' : ''}`}
      style={[styles.bar, { backgroundColor: colors.board }]}
    >
      <Text numberOfLines={1} style={[styles.text, { color: passed ? colors.error : colors.ink }]}>
        ⚔️ Rakip: {duel.name ? `${duel.name} · ` : ''}
        {time}
        {duel.hints ? ` · ${duel.hints} ipucu` : ''}
        {passed ? ' · süresini geçtin' : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: DUEL_BAR_HEIGHT,
    borderRadius: DUEL_BAR_HEIGHT / 2,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  text: { fontFamily: fonts.bold, fontSize: 14, fontVariant: ['tabular-nums'] },
});
