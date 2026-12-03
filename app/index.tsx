import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemePicker } from '../src/components/ThemePicker';
import { useGameStore } from '../src/store/gameStore';
import { useColors, useThemeStyle } from '../src/theme/colors';
import { fonts } from '../src/theme/typography';

// Ana menü — geçici "Yeni oyun (Orta)" ve tema düğmesi. Asıl tasarım Faz 4'te.
export default function HomeScreen() {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const insets = useSafeAreaInsets();
  const newGame = useGameStore((s) => s.newGame);
  const [themeOpen, setThemeOpen] = useState(false);

  const start = () => {
    newGame('orta');
    router.push('/game');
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
      <View style={[styles.buttonBase, { backgroundColor: colors.bgShadow, borderRadius: radius }]}>
        <Pressable
          onPress={start}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.board,
              borderRadius: radius,
              transform: [{ translateY: pressed ? 3 : 0 }],
            },
          ]}
        >
          <Text style={[styles.buttonText, { color: colors.user }]}>Yeni oyun (Orta)</Text>
        </Pressable>
      </View>

      <Modal
        visible={themeOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setThemeOpen(false)}
      >
        <View style={styles.sheetRoot}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setThemeOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Kapat"
          >
            {/* Perde: selectedInk her temada koyudur; yarı saydam kullanılır. */}
            <View
              style={[
                StyleSheet.absoluteFill,
                styles.scrim,
                { backgroundColor: colors.selectedInk },
              ]}
            />
          </Pressable>
          <View
            style={[
              styles.sheet,
              { backgroundColor: colors.board, paddingBottom: insets.bottom + 20 },
            ]}
          >
            <View style={[styles.grabber, { backgroundColor: colors.line }]} />
            <ThemePicker />
            <Pressable
              onPress={() => setThemeOpen(false)}
              accessibilityRole="button"
              style={[styles.done, { backgroundColor: colors.selected, borderRadius: radius }]}
            >
              <Text style={[styles.doneText, { color: colors.selectedInk }]}>Tamam</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
  buttonBase: { paddingBottom: 4 },
  button: { paddingHorizontal: 32, paddingVertical: 16 },
  buttonText: { fontFamily: fonts.black, fontSize: 20 },
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  scrim: { opacity: 0.4 },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 16,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2 },
  done: { alignItems: 'center', paddingVertical: 14 },
  doneText: { fontFamily: fonts.black, fontSize: 17 },
});
