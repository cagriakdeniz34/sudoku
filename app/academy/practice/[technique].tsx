import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { taskText } from '../../../src/academy/exercise';
import { ROUND_SIZE, isPlacementTechnique, isTechnique, starText } from '../../../src/academy/path';
import { openTechniquePuzzle } from '../../../src/academy/realPuzzle';
import {
  check,
  clearRemoved,
  currentPosition,
  isFinished,
  next,
  pressDigit,
  selectCell,
  sessionOverlay,
  sessionStars,
  startSession,
  type Session,
} from '../../../src/academy/session';
import { AcademyBoard, useAcademyBoardSize } from '../../../src/components/AcademyBoard';
import { DigitKeys, PAD_HEIGHT } from '../../../src/components/NumberPad';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { SmallButton } from '../../../src/components/SmallButton';
import type { Technique } from '../../../src/engine';
import { useAcademyStore } from '../../../src/store/academyStore';
import { useColors, useThemeStyle } from '../../../src/theme/colors';
import { fonts } from '../../../src/theme/typography';
import { TECHNIQUE_NAMES } from '../../../src/utils/hintText';

/** Başlık + metin kartı + tuşlar + düğme satırı için ayrılan yükseklik. */
const RESERVED = 52 + 120 + PAD_HEIGHT + 44 + 48;

/** Faz 11.3 — alıştırma turu: üç konum, yanlışta kısmi ipucu, ikinci yanlışta tam çözüm. */
export default function PracticeScreen() {
  const { technique } = useLocalSearchParams<{ technique: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  if (!isTechnique(technique)) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
        <ScreenHeader title="Alıştırma" />
        <Text style={[styles.text, { color: colors.onBg }]}>Bu alıştırma bulunamadı.</Text>
      </View>
    );
  }
  return <Practice key={technique} technique={technique} />;
}

function Practice({ technique: t }: { technique: Technique }) {
  const colors = useColors();
  const themeStyle = useThemeStyle();
  const insets = useSafeAreaInsets();
  const recordRound = useAcademyStore((s) => s.recordRound);
  const round = useAcademyStore((s) => s.progress[t]?.rounds ?? 0);
  const [session, setSession] = useState<Session>(() => startSession(t, round));
  // Tur bitince ilerleme bir kez kaydedilir; "Yeni tur" sıradaki konumları açar.
  const recorded = useRef(false);
  const [message, setMessage] = useState<string | null>(null);
  const boardSize = useAcademyBoardSize(RESERVED);

  const position = currentPosition(session);
  const overlay = useMemo(() => sessionOverlay(session), [session]);
  const placement = isPlacementTechnique(t);
  const card = [styles.card, { backgroundColor: colors.board, borderRadius: themeStyle.radius }];

  const update = (s: Session) => {
    if (isFinished(s) && !recorded.current) {
      recorded.current = true;
      recordRound(t, sessionStars(s));
    }
    setSession(s);
  };

  const newRound = () => {
    recorded.current = false;
    setMessage(null);
    setSession(startSession(t, useAcademyStore.getState().progress[t]?.rounds ?? 0));
  };

  const tryReal = () => {
    const turn = useAcademyStore.getState().progress[t]?.rounds ?? 0;
    if (openTechniquePuzzle(t, turn)) router.push('/game');
    else setMessage('Bu teknik için hazır bulmaca açılamadı.');
  };

  const header = <ScreenHeader title={TECHNIQUE_NAMES[t]} />;
  const frame = {
    backgroundColor: colors.bg,
    paddingTop: insets.top,
    paddingLeft: insets.left + 12,
    paddingRight: insets.right + 12,
    paddingBottom: insets.bottom + 12,
  };

  if (isFinished(session) || !position) {
    const stars = starText(isFinished(session) ? sessionStars(session) : 0);
    return (
      <View style={[styles.screen, frame]}>
        {header}
        <View style={styles.result}>
          <View style={card} accessibilityLiveRegion="polite">
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.ink }]}>
              {position || isFinished(session) ? 'Tur tamamlandı' : 'Alıştırma bulunamadı'}
            </Text>
            {isFinished(session) ? (
              <>
                <Text
                  accessibilityLabel={stars.label}
                  style={[styles.bigStars, { color: colors.user }]}
                >
                  {stars.text}
                </Text>
                <Text style={[styles.text, { color: colors.ink }]}>
                  {session.wrongs === 0
                    ? 'Hatasız! Bu tekniği iyi tanıyorsun.'
                    : session.wrongs === 1
                      ? 'Bir ipucuyla tamamladın.'
                      : `${session.wrongs} yanlışla tamamladın. Bir tur daha denemek pekiştirir.`}
                </Text>
              </>
            ) : null}
            {message ? <Text style={[styles.text, { color: colors.error }]}>{message}</Text> : null}
          </View>
          <View style={styles.column}>
            <SmallButton label="Yeni tur" primary onPress={newRound} />
            <SmallButton label="Gerçek bulmacada dene" onPress={tryReal} />
            <SmallButton
              label="Ders"
              onPress={() =>
                router.replace({
                  pathname: '/academy/lesson/[technique]',
                  params: { technique: t },
                })
              }
            />
            <SmallButton
              label="Akademi"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/academy'))}
            />
          </View>
        </View>
      </View>
    );
  }

  const solving = session.phase === 'cozuluyor';
  const text = session.message ?? taskText(t);
  const tone =
    session.phase === 'dogru'
      ? colors.user
      : session.phase === 'cozuluyor' && session.tries > 0
        ? colors.error
        : colors.ink;

  return (
    <View style={[styles.screen, frame]}>
      {header}
      <Text style={[styles.counter, { color: colors.onBg }]}>
        Alıştırma {session.k + 1}/{ROUND_SIZE}
        {session.wrongs ? ` · ${session.wrongs} yanlış` : ''}
      </Text>
      <View style={[card, styles.messageCard]} accessibilityLiveRegion="polite">
        <Text style={[styles.text, { color: tone }]}>{text}</Text>
      </View>
      <View style={styles.center}>
        <AcademyBoard
          position={position}
          overlay={overlay}
          size={boardSize}
          onPress={(i) => update(selectCell(session, i))}
        />
      </View>
      {solving ? (
        <View style={[styles.controls, { width: boardSize }]}>
          <DigitKeys
            width={boardSize}
            colors={colors}
            themeStyle={themeStyle}
            onPress={(d) => update(pressDigit(session, d))}
            faint={!placement}
            label={(d) => (placement ? `${d} yaz` : `${d} adayını sil veya geri al`)}
          />
          {placement ? null : (
            <View style={styles.row}>
              <SmallButton label="Temizle" onPress={() => update(clearRemoved(session))} />
              <SmallButton label="Kontrol et" primary onPress={() => update(check(session))} />
            </View>
          )}
        </View>
      ) : (
        <View style={[styles.controls, { width: boardSize }]}>
          <SmallButton
            label={session.k + 1 < ROUND_SIZE ? 'Sonraki ›' : 'Turu bitir'}
            primary
            onPress={() => update(next(session))}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { alignItems: 'center' },
  counter: { fontFamily: fonts.bold, fontSize: 14, textAlign: 'center', marginBottom: 6 },
  card: { padding: 14, gap: 8 },
  messageCard: { minHeight: 96, justifyContent: 'center', marginBottom: 10 },
  heading: { fontFamily: fonts.black, fontSize: 20, textAlign: 'center' },
  bigStars: { fontFamily: fonts.black, fontSize: 40, textAlign: 'center', letterSpacing: 4 },
  text: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 23 },
  controls: { alignSelf: 'center', gap: 10, marginTop: 6 },
  row: { flexDirection: 'row', gap: 10 },
  result: { flex: 1, justifyContent: 'center', gap: 16 },
  column: { gap: 10 },
});
