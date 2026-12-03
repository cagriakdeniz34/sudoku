import { StyleSheet, Text, View } from 'react-native';

import { useGameStore } from '../store/gameStore';
import { useStatsStore } from '../store/statsStore';
import { useColors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { formatTime } from '../utils/format';
import { BottomSheet } from './BottomSheet';
import { SheetButton } from './SheetButton';

interface Props {
  mistakeLimit: number | null;
  onNewGame: () => void;
  onRetry: () => void;
  onMenu: () => void;
}

/** Bölüm 8.3 — kazanma / kaybetme alt sayfası. */
export function ResultSheet({ mistakeLimit, onNewGame, onRetry, onMenu }: Props) {
  const colors = useColors();
  const game = useGameStore((s) => s.game);
  const newRecord = useGameStore((s) => s.newRecord);
  const status = game?.status;
  const visible = status === 'won' || status === 'lost';
  const won = status === 'won';
  const daily = game?.mode === 'daily';
  const dailyStreak = useStatsStore((s) => s.stats.daily.currentStreak);

  const rows: [string, string][] = game
    ? [
        ['Süre', formatTime(game.elapsedMs)],
        ['Hata', mistakeLimit ? `${game.mistakes}/${mistakeLimit}` : String(game.mistakes)],
        ['İpucu', String(game.hintsUsed)],
      ]
    : [];

  return (
    <BottomSheet visible={visible} onRequestClose={onMenu} dismissOnBackdrop={false}>
      <View accessibilityLiveRegion="polite" style={styles.header}>
        <Text style={[styles.title, { color: won ? colors.user : colors.error }]}>
          {won ? 'Tebrikler!' : 'Oyun bitti'}
        </Text>
        <Text style={[styles.subtitle, { color: colors.note }]}>
          {won
            ? daily
              ? `Günlük bulmacayı çözdün. Günlük seri: ${dailyStreak}`
              : 'Bulmacayı çözdün.'
            : mistakeLimit
              ? `${mistakeLimit} hata hakkın doldu.`
              : 'Hata hakkın doldu.'}
        </Text>
      </View>
      {won && newRecord ? (
        <View style={[styles.record, { backgroundColor: colors.selected }]}>
          <Text style={[styles.recordText, { color: colors.selectedInk }]}>
            🏆 Yeni kişisel rekor!
          </Text>
        </View>
      ) : null}
      {won && game?.assisted ? (
        <Text style={[styles.assisted, { color: colors.note }]}>
          Otomatik not kullanıldığı için bu oyun rekora girmez.
        </Text>
      ) : null}
      <View style={[styles.stats, { backgroundColor: colors.peer }]}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.stat} accessible accessibilityLabel={`${label} ${value}`}>
            <Text style={[styles.statValue, { color: colors.ink }]}>{value}</Text>
            <Text style={[styles.statLabel, { color: colors.note }]}>{label}</Text>
          </View>
        ))}
      </View>
      <View style={styles.buttons}>
        {won ? (
          <SheetButton
            label={daily ? 'Yeni oyun' : 'Yeni oyun (aynı zorluk)'}
            onPress={onNewGame}
          />
        ) : (
          <>
            <SheetButton label="Bu bulmacayı tekrar dene" onPress={onRetry} />
            <SheetButton label="Yeni bulmaca" onPress={onNewGame} variant="secondary" />
          </>
        )}
        <SheetButton label="Ana menü" onPress={onMenu} variant="secondary" />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: 4 },
  title: { fontFamily: fonts.black, fontSize: 30 },
  subtitle: { fontFamily: fonts.bold, fontSize: 15 },
  stats: { flexDirection: 'row', borderRadius: 16, paddingVertical: 14 },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: fonts.black, fontSize: 22, fontVariant: ['tabular-nums'] },
  statLabel: { fontFamily: fonts.bold, fontSize: 13 },
  buttons: { gap: 10 },
  record: { alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14 },
  recordText: { fontFamily: fonts.black, fontSize: 15 },
  assisted: { fontFamily: fonts.bold, fontSize: 13, textAlign: 'center' },
});
