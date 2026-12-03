import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { liveElapsed, useGameStore, type GameMode } from '../store/gameStore';
import type { Palette } from '../theme/colors';
import { fonts } from '../theme/typography';
import { DIFFICULTY_LABELS, formatTime } from '../utils/format';

export const HEADER_HEIGHT = 52;
/** İşleyen süre bu aralıkla store'a aktarılır (ve dolayısıyla kaydedilir) — Bölüm 16. */
const FLUSH_EVERY_S = 5;

interface Props {
  colors: Palette;
  mistakeLimit: number | null;
  showMistakes?: boolean;
  showTimer?: boolean;
  onBack: () => void;
  /** Zorluk etiketine dokununca (bulmaca kodu sayfası, Faz 9.3). */
  onCodePress?: () => void;
}

const MODE_PREFIX: Record<GameMode, string> = {
  normal: '',
  daily: 'Günlük · ',
  weekly: 'Haftalık · ',
  code: 'Kodlu · ',
};

/**
 * Süre store'da "kaydedilmiş süre + işlemeye başladığı an" olarak tutulur; burada yalnızca
 * saniyede bir yeniden çizilir. Kazanma/kaybetme/duraklatma anında store süreyi kendisi
 * katladığı için hiçbir saniye kaybolmaz.
 */
export function useLiveElapsed(flush = true): number {
  const game = useGameStore((s) => s.game);
  const runningSince = useGameStore((s) => s.runningSince);
  const tick = useGameStore((s) => s.tick);
  const [now, setNow] = useState(() => Date.now());
  const running = runningSince !== null;

  useEffect(() => {
    if (!running) return;
    let seconds = 0;
    const id = setInterval(() => {
      setNow(Date.now());
      // Süreyi store'a yalnızca başlık aktarır (rakip satırı gibi ikinci okuyucular aktarmaz).
      if (flush && ++seconds % FLUSH_EVERY_S === 0) tick();
    }, 1000);
    return () => clearInterval(id);
  }, [running, tick, flush]);

  return liveElapsed({ game, runningSince }, Math.max(now, runningSince ?? 0));
}

export function GameHeader({
  colors,
  mistakeLimit,
  showMistakes = true,
  showTimer = true,
  onBack,
  onCodePress,
}: Props) {
  const difficulty = useGameStore((s) => s.game?.difficulty);
  const mode = useGameStore((s) => (s.game?.duel ? 'duel' : (s.game?.mode ?? 'normal')));
  const mistakes = useGameStore((s) => s.game?.mistakes ?? 0);
  const playing = useGameStore((s) => s.game?.status === 'playing');
  const paused = useGameStore((s) => s.paused);
  const pause = useGameStore((s) => s.pause);
  const resume = useGameStore((s) => s.resume);
  const elapsed = useLiveElapsed();
  const text = { color: colors.onBg };
  const prefix = mode === 'duel' ? 'Düello · ' : MODE_PREFIX[mode];
  const label = difficulty ? `${prefix}${DIFFICULTY_LABELS[difficulty]}` : '';

  return (
    <View style={[styles.row, { height: HEADER_HEIGHT }]}>
      <Pressable
        onPress={onBack}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Geri"
        style={styles.iconButton}
      >
        <Text style={[styles.icon, text]}>‹</Text>
      </Pressable>
      <Pressable
        onPress={onCodePress}
        disabled={!onCodePress}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={label ? `${label}. Bulmaca kodunu göster` : undefined}
        style={styles.difficultyButton}
      >
        <Text style={[styles.difficulty, text]} numberOfLines={1} accessibilityRole="header">
          {label}
          {label && onCodePress ? <Text style={styles.codeHint}> ⓘ</Text> : null}
        </Text>
      </Pressable>
      {showMistakes ? (
        <Text
          style={[styles.info, text]}
          accessibilityLabel={`Hata ${mistakes}${mistakeLimit ? ` / ${mistakeLimit}` : ''}`}
        >
          Hata {mistakes}
          {mistakeLimit ? `/${mistakeLimit}` : ''}
        </Text>
      ) : null}
      {/* Süre gizliyken de arka planda tutulur (Bölüm 11). */}
      {showTimer ? (
        <Text
          style={[styles.info, styles.time, text]}
          accessibilityLabel={`Süre ${formatTime(elapsed)}`}
        >
          {formatTime(elapsed)}
        </Text>
      ) : null}
      <Pressable
        onPress={paused ? resume : pause}
        disabled={!playing}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={paused ? 'Devam et' : 'Duraklat'}
        accessibilityState={{ disabled: !playing }}
        style={[styles.iconButton, { opacity: playing ? 1 : 0.45 }]}
      >
        <Text style={[styles.pause, text]}>{paused ? '▶' : 'II'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 36, fontFamily: fonts.bold, lineHeight: 40 },
  pause: { fontSize: 18, fontFamily: fonts.black, letterSpacing: -1 },
  difficultyButton: { flex: 1, minHeight: 44, justifyContent: 'center' },
  difficulty: { fontSize: 18, fontFamily: fonts.black },
  codeHint: { fontSize: 14, fontFamily: fonts.bold },
  info: { fontSize: 15, fontFamily: fonts.bold },
  time: { minWidth: 48, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
