import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Board, boardFootprint } from '../src/components/Board';
import { GameHeader, HEADER_HEIGHT } from '../src/components/GameHeader';
import { NumberPad, PAD_HEIGHT } from '../src/components/NumberPad';
import { Toolbar, TOOLBAR_HEIGHT } from '../src/components/Toolbar';
import { useGameStore } from '../src/store/gameStore';
import { useColors, useThemeStyle } from '../src/theme/colors';
import { fonts } from '../src/theme/typography';

const GAP = 14;
// Faz 4'te ayarlardan gelecek (Bölüm 11).
const MISTAKE_LIMIT = 3;

export default function GameScreen() {
  const colors = useColors();
  const themeStyle = useThemeStyle();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const hasGame = useGameStore((s) => s.game !== null);
  const won = useGameStore((s) => s.game?.status === 'won');

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Tahta: genişliğin ~%94'ü; kısa ekranlarda tuş takımına yer kalacak şekilde küçülür (Bölüm 8.2).
  const contentWidth = width - insets.left - insets.right;
  const reserved =
    insets.top + insets.bottom + HEADER_HEIGHT + TOOLBAR_HEIGHT + PAD_HEIGHT + GAP * 4;
  const boardSize = Math.floor(
    Math.max(200, Math.min(contentWidth * 0.94, height - reserved - boardFootprint(0))),
  );

  if (!hasGame) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.bg }]}>
        <Text style={[styles.message, { color: colors.onBg }]}>Aktif oyun yok.</Text>
        <Pressable
          onPress={() => router.replace('/')}
          accessibilityRole="button"
          style={[styles.button, { backgroundColor: colors.board }]}
        >
          <Text style={[styles.buttonText, { color: colors.user }]}>Ana menü</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.bg,
          paddingTop: insets.top,
          paddingBottom: insets.bottom + GAP,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View style={{ width: boardSize }}>
        <GameHeader colors={colors} mistakeLimit={MISTAKE_LIMIT} onBack={onBack} />
      </View>
      <View style={styles.boardArea}>
        <Board size={boardSize} colors={colors} themeStyle={themeStyle} />
        {won ? (
          // Geçici: sonuç sayfası Faz 3'te gelecek.
          <Text style={[styles.message, { color: colors.onBg }]}>
            Tebrikler, bulmaca tamamlandı!
          </Text>
        ) : null}
      </View>
      <View style={{ width: boardSize, gap: GAP }}>
        <Toolbar colors={colors} />
        <NumberPad width={boardSize} colors={colors} themeStyle={themeStyle} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center' },
  boardArea: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  message: { fontFamily: fonts.bold, fontSize: 16, textAlign: 'center' },
  button: { paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12 },
  buttonText: { fontFamily: fonts.black, fontSize: 18 },
});
