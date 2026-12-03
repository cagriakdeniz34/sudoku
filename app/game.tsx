import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Board, boardFootprint } from '../src/components/Board';
import { GameHeader, HEADER_HEIGHT } from '../src/components/GameHeader';
import { HintPanel } from '../src/components/HintPanel';
import { NumberPad, PAD_HEIGHT } from '../src/components/NumberPad';
import { ResultSheet } from '../src/components/ResultSheet';
import { SheetButton } from '../src/components/SheetButton';
import { Toolbar, TOOLBAR_HEIGHT } from '../src/components/Toolbar';
import { flushSave, useGameStore } from '../src/store/gameStore';
import { useMistakeLimit, useSettingsStore } from '../src/store/settingsStore';
import { useColors, useThemeStyle } from '../src/theme/colors';
import { fonts } from '../src/theme/typography';
import { useGameHaptics } from '../src/utils/haptics';

const GAP = 14;

export default function GameScreen() {
  const colors = useColors();
  const themeStyle = useThemeStyle();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const gameId = useGameStore((s) => s.game?.id);
  const paused = useGameStore((s) => s.paused);
  const difficulty = useGameStore((s) => s.game?.difficulty);
  const mistakeLimit = useMistakeLimit();
  const showMistakes = useSettingsStore((s) => s.showMistakes);
  const showTimer = useSettingsStore((s) => s.showTimer);
  const highlightPeers = useSettingsStore((s) => s.highlightPeers);
  const highlightSameDigits = useSettingsStore((s) => s.highlightSameDigits);
  const hideCompletedDigits = useSettingsStore((s) => s.hideCompletedDigits);
  const showAutoNotes = useSettingsStore((s) => s.autoNotes);
  const hintOpen = useGameStore((s) => s.hintInfo !== null);

  useGameHaptics();

  // Süre yalnızca bu ekran odaktayken işler; yeni/sıfırlanan oyunda (id değişir) yeniden başlar.
  useFocusEffect(
    useCallback(() => {
      if (!gameId) return;
      useGameStore.getState().startClock();
      return () => useGameStore.getState().stopClock();
    }, [gameId]),
  );

  // Uygulama arka plana geçince oyun duraklar ve kayıt hemen yazılır (Bölüm 4.10).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') {
        useGameStore.getState().pause();
        void flushSave();
      }
    });
    return () => sub.remove();
  }, []);

  const goMenu = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Tahta: genişliğin ~%94'ü; kısa ekranlarda tuş takımına yer kalacak şekilde küçülür (Bölüm 8.2).
  const contentWidth = width - insets.left - insets.right;
  const reserved =
    insets.top + insets.bottom + HEADER_HEIGHT + TOOLBAR_HEIGHT + PAD_HEIGHT + GAP * 4;
  const boardSize = Math.floor(
    Math.max(200, Math.min(contentWidth * 0.94, height - reserved - boardFootprint(0))),
  );

  if (!gameId) {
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
        <GameHeader
          colors={colors}
          mistakeLimit={mistakeLimit}
          showMistakes={showMistakes}
          showTimer={showTimer}
          onBack={goMenu}
        />
      </View>
      <View style={styles.boardArea}>
        {paused ? (
          // Duraklatınca tahta gizlenir ki kopya çekilemesin (Bölüm 8.6).
          <View
            style={[
              styles.pausedBoard,
              {
                width: boardSize,
                height: boardFootprint(boardSize),
                backgroundColor: colors.board,
                borderRadius: themeStyle.radius,
              },
            ]}
          >
            <Text style={[styles.pausedTitle, { color: colors.ink }]}>Duraklatıldı</Text>
            <View style={styles.resume}>
              <SheetButton label="Devam et" onPress={() => useGameStore.getState().resume()} />
            </View>
          </View>
        ) : (
          <Board
            size={boardSize}
            colors={colors}
            themeStyle={themeStyle}
            highlightPeers={highlightPeers}
            highlightSameDigits={highlightSameDigits}
            showErrors={showMistakes}
          />
        )}
      </View>
      <View style={{ width: boardSize, gap: GAP }}>
        {hintOpen ? (
          // Akıllı ipucu açıklaması araç çubuğu + tuş takımının yerini alır (aynı yükseklik).
          <HintPanel
            height={TOOLBAR_HEIGHT + GAP + PAD_HEIGHT}
            colors={colors}
            themeStyle={themeStyle}
          />
        ) : (
          <>
            <Toolbar colors={colors} showAutoNotes={showAutoNotes} />
            <NumberPad
              width={boardSize}
              colors={colors}
              themeStyle={themeStyle}
              hideCompletedDigits={hideCompletedDigits}
            />
          </>
        )}
      </View>

      <ResultSheet
        mistakeLimit={mistakeLimit}
        onNewGame={() => difficulty && useGameStore.getState().newGame(difficulty)}
        onRetry={() => useGameStore.getState().restartSame()}
        onMenu={goMenu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center' },
  boardArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pausedBoard: { alignItems: 'center', justifyContent: 'center', gap: 20 },
  pausedTitle: { fontFamily: fonts.black, fontSize: 26 },
  resume: { width: '60%' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  message: { fontFamily: fonts.bold, fontSize: 16, textAlign: 'center' },
  button: { paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12 },
  buttonText: { fontFamily: fonts.black, fontSize: 18 },
});
