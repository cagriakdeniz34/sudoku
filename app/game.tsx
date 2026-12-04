import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Board, boardFootprint } from '../src/components/Board';
import { CodeSheet } from '../src/components/CodeSheet';
import { DuelBar } from '../src/components/DuelBar';
import { GameHeader, HEADER_HEIGHT } from '../src/components/GameHeader';
import { HINT_PANEL_MIN, HintPanel } from '../src/components/HintPanel';
import { NumberPad, PAD_HEIGHT } from '../src/components/NumberPad';
import { ResultSheet } from '../src/components/ResultSheet';
import { SheetButton } from '../src/components/SheetButton';
import { Toolbar, TOOLBAR_HEIGHT } from '../src/components/Toolbar';
import { flushSave, useGameStore } from '../src/store/gameStore';
import { useMistakeLimit, useSettingsStore } from '../src/store/settingsStore';
import { useColors, useThemeStyle } from '../src/theme/colors';
import { fonts } from '../src/theme/typography';
import { gameLayout } from '../src/utils/gameLayout';
import { useGameHaptics } from '../src/utils/haptics';
import { IS_WEB, frameWidth } from '../src/utils/platform';
import { useToast } from '../src/utils/useToast';

const GAP = 14;
/** Araç çubuğu + tuş takımı bloğunun yüksekliği. */
const CONTROLS_HEIGHT = TOOLBAR_HEIGHT + GAP + PAD_HEIGHT;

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
  const hasDuel = useGameStore((s) => !!s.game?.duel);
  const notice = useGameStore((s) => s.notice);
  // Otomatik bitirme sürerken tahta ve tuşlar dokunmaya kapalı.
  const finishing = useGameStore((s) => s.finishing);
  const [toast, showToast] = useToast(1800);
  useEffect(() => {
    if (notice) showToast(notice.text);
  }, [notice, showToast]);
  const [codeOpen, setCodeOpen] = useState(false);
  // Başlığın altındaki alanın ölçülen yüksekliği (ilk karede tahmin kullanılır).
  const [measuredBody, setMeasuredBody] = useState(0);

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

  // Web: klavyeden "L" sayı kilidini açar/kapatır (yazı alanındayken ve kısayol tuşlarıyla değil).
  useEffect(() => {
    if (!IS_WEB || typeof document === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable))
        return;
      if (e.key === 'l' || e.key === 'L') {
        const s = useGameStore.getState();
        if (s.game?.status === 'playing' && !s.paused) s.toggleLock();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const goMenu = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Düzen (Bölüm 8.2): bkz. gameLayout. İpucu paneli açılınca tahta ne küçülür ne kayar.
  const bodyHeight = measuredBody || height - insets.top - insets.bottom - HEADER_HEIGHT;
  const { boardSize, topSpace, panelMax } = gameLayout({
    contentWidth: frameWidth(width) - insets.left - insets.right,
    bodyHeight,
    boardExtra: boardFootprint(0),
    controlsHeight: CONTROLS_HEIGHT,
    panelMin: HINT_PANEL_MIN,
    gap: GAP,
  });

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
          paddingBottom: insets.bottom,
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
          onCodePress={() => setCodeOpen(true)}
        />
        {hasDuel ? <DuelBar colors={colors} /> : null}
      </View>
      <View
        accessibilityElementsHidden={finishing}
        style={[
          styles.body,
          { paddingTop: topSpace, gap: GAP, pointerEvents: finishing ? 'none' : 'auto' },
        ]}
        onLayout={(e) => setMeasuredBody(Math.round(e.nativeEvent.layout.height))}
      >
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
        <View style={{ width: boardSize, gap: GAP }}>
          {hintOpen ? (
            // Akıllı ipucu açıklaması araç çubuğu + tuş takımının yerini alır; metne göre
            // HINT_PANEL_MIN ile panelMax arasında büyür.
            <HintPanel maxHeight={panelMax} colors={colors} themeStyle={themeStyle} />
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
      </View>

      {toast ? (
        <View
          pointerEvents="none"
          style={[styles.toastWrap, { top: insets.top + HEADER_HEIGHT + 8 }]}
        >
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.toast, { backgroundColor: colors.ink, color: colors.board }]}
          >
            {toast}
          </Text>
        </View>
      ) : null}

      <CodeSheet visible={codeOpen} onClose={() => setCodeOpen(false)} />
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
  body: { flex: 1, alignSelf: 'stretch', alignItems: 'center' },
  pausedBoard: { alignItems: 'center', justifyContent: 'center', gap: 20 },
  pausedTitle: { fontFamily: fonts.black, fontSize: 26 },
  resume: { width: '60%' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  message: { fontFamily: fonts.bold, fontSize: 16, textAlign: 'center' },
  button: { paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12 },
  buttonText: { fontFamily: fonts.black, fontSize: 18 },
  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: {
    fontFamily: fonts.black,
    fontSize: 15,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 18,
    overflow: 'hidden',
  },
});
