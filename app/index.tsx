import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '../src/components/BottomSheet';
import { SheetButton } from '../src/components/SheetButton';
import { ThemePicker } from '../src/components/ThemePicker';
import { useGameStore } from '../src/store/gameStore';
import { useColors, useThemeStyle } from '../src/theme/colors';
import { fonts } from '../src/theme/typography';
import { DIFFICULTY_LABELS, formatTime } from '../src/utils/format';

interface MenuButtonProps {
  label: string;
  sublabel?: string;
  onPress: () => void;
}

function MenuButton({ label, sublabel, onPress }: MenuButtonProps) {
  const colors = useColors();
  const { radius } = useThemeStyle();
  return (
    <View style={[styles.buttonBase, { backgroundColor: colors.bgShadow, borderRadius: radius }]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={sublabel ? `${label}, ${sublabel}` : label}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: colors.board,
            borderRadius: radius,
            transform: [{ translateY: pressed ? 3 : 0 }],
          },
        ]}
      >
        <Text style={[styles.buttonText, { color: colors.user }]}>{label}</Text>
        {sublabel ? (
          <Text style={[styles.buttonSub, { color: colors.note }]}>{sublabel}</Text>
        ) : null}
      </Pressable>
    </View>
  );
}

// Ana menü — Faz 3: Devam et + geçici "Yeni oyun (Orta)". Asıl tasarım Faz 4'te.
export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const saved = useGameStore((s) => (s.game?.status === 'playing' ? s.game : null));
  const newGame = useGameStore((s) => s.newGame);
  const [themeOpen, setThemeOpen] = useState(false);

  const start = () => {
    newGame('orta');
    router.push('/game');
  };

  const onNewGame = () => {
    if (!saved) return start();
    Alert.alert('Yeni oyun', 'Mevcut oyun silinecek.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Yeni oyun', style: 'destructive', onPress: start },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <Pressable
        onPress={() => setThemeOpen(true)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Tema"
        style={[styles.themeButton, { top: insets.top + 8, right: insets.right + 12 }]}
      >
        <Text style={styles.themeIcon}>🎨</Text>
      </Pressable>

      <Text style={[styles.title, { color: colors.onBg }]}>Sudoku</Text>
      <View style={styles.buttons}>
        {saved ? (
          <MenuButton
            label="Devam et"
            sublabel={`${DIFFICULTY_LABELS[saved.difficulty]} · ${formatTime(saved.elapsedMs)}`}
            onPress={() => router.push('/game')}
          />
        ) : null}
        <MenuButton label="Yeni oyun (Orta)" onPress={onNewGame} />
      </View>

      <BottomSheet visible={themeOpen} onRequestClose={() => setThemeOpen(false)}>
        <ThemePicker />
        <SheetButton label="Tamam" onPress={() => setThemeOpen(false)} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 32 },
  themeButton: {
    position: 'absolute',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeIcon: { fontSize: 26 },
  title: { fontFamily: fonts.black, fontSize: 56 },
  buttons: { width: 260, gap: 14 },
  buttonBase: { paddingBottom: 4 },
  button: { alignItems: 'center', paddingHorizontal: 24, paddingVertical: 14 },
  buttonText: { fontFamily: fonts.black, fontSize: 20 },
  buttonSub: { fontFamily: fonts.bold, fontSize: 13, marginTop: 2 },
});
