import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useGameStore } from '../src/store/gameStore';
import { useColors } from '../src/theme/colors';
import { fonts } from '../src/theme/typography';

// Ana menü — Faz 2: geçici "Yeni oyun (Orta)" düğmesi. Asıl tasarım Faz 4'te.
export default function HomeScreen() {
  const colors = useColors();
  const newGame = useGameStore((s) => s.newGame);

  const start = () => {
    newGame('orta');
    router.push('/game');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <Text style={[styles.title, { color: colors.onBg }]}>Sudoku</Text>
      <Pressable
        onPress={start}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.board, transform: [{ translateY: pressed ? 3 : 0 }] },
        ]}
      >
        <Text style={[styles.buttonText, { color: colors.user }]}>Yeni oyun (Orta)</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 32 },
  title: { fontFamily: fonts.black, fontSize: 56 },
  button: { paddingHorizontal: 32, paddingVertical: 16, borderRadius: 12 },
  buttonText: { fontFamily: fonts.black, fontSize: 20 },
});
