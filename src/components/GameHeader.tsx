import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useGameStore } from '../store/gameStore';
import type { Palette } from '../theme/colors';
import { fonts } from '../theme/typography';
import { DIFFICULTY_LABELS, formatTime } from '../utils/format';

export const HEADER_HEIGHT = 52;
const FLUSH_MS = 5000;

interface Props {
  colors: Palette;
  mistakeLimit: number | null;
  onBack: () => void;
}

/**
 * Süre store'a her saniye yazılmaz (Bölüm 16): yerel sayaçla çizilir,
 * 5 saniyede bir ve ekrandan çıkarken tick() ile store'a aktarılır.
 */
function useLiveElapsed(): number {
  const elapsedMs = useGameStore((s) => s.game?.elapsedMs ?? 0);
  const running = useGameStore((s) => s.game?.status === 'playing' && !s.paused);
  const tick = useGameStore((s) => s.tick);
  const [pending, setPending] = useState(0);
  const pendingRef = useRef(0);

  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      pendingRef.current += now - last;
      last = now;
      if (pendingRef.current >= FLUSH_MS) {
        const d = pendingRef.current;
        pendingRef.current = 0;
        tick(d);
      }
      setPending(pendingRef.current);
    }, 1000);
    return () => {
      clearInterval(id);
      pendingRef.current += Date.now() - last;
      const d = pendingRef.current;
      pendingRef.current = 0;
      setPending(0);
      tick(d);
    };
  }, [running, tick]);

  return elapsedMs + pending;
}

export function GameHeader({ colors, mistakeLimit, onBack }: Props) {
  const difficulty = useGameStore((s) => s.game?.difficulty);
  const mistakes = useGameStore((s) => s.game?.mistakes ?? 0);
  const elapsed = useLiveElapsed();
  const text = { color: colors.onBg };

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
      <Text style={[styles.difficulty, text]} numberOfLines={1}>
        {difficulty ? DIFFICULTY_LABELS[difficulty] : ''}
      </Text>
      <Text
        style={[styles.info, text]}
        accessibilityLabel={`Hata ${mistakes}${mistakeLimit ? ` / ${mistakeLimit}` : ''}`}
      >
        Hata {mistakes}
        {mistakeLimit ? `/${mistakeLimit}` : ''}
      </Text>
      <Text
        style={[styles.info, styles.time, text]}
        accessibilityLabel={`Süre ${formatTime(elapsed)}`}
      >
        {formatTime(elapsed)}
      </Text>
      {/* Duraklatma Faz 3'te etkinleşecek. */}
      <Pressable
        disabled
        accessibilityRole="button"
        accessibilityLabel="Duraklat"
        accessibilityState={{ disabled: true }}
        style={[styles.iconButton, { opacity: 0.45 }]}
      >
        <Text style={[styles.pause, text]}>II</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 36, fontFamily: fonts.bold, lineHeight: 40 },
  pause: { fontSize: 18, fontFamily: fonts.black, letterSpacing: -1 },
  difficulty: { flex: 1, fontSize: 18, fontFamily: fonts.black },
  info: { fontSize: 15, fontFamily: fonts.bold },
  time: { minWidth: 48, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
