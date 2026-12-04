import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { positionsFor } from '../../../src/academy/data';
import { exampleFrames } from '../../../src/academy/exercise';
import { LESSONS } from '../../../src/academy/lessons';
import { ACADEMY_PATH, isTechnique, isUnlocked } from '../../../src/academy/path';
import { AcademyBoard, useAcademyBoardSize } from '../../../src/components/AcademyBoard';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { SmallButton } from '../../../src/components/SmallButton';
import { starsOf, useAcademyStore } from '../../../src/store/academyStore';
import { useColors, useThemeStyle } from '../../../src/theme/colors';
import { fonts } from '../../../src/theme/typography';
import { TECHNIQUE_NAMES } from '../../../src/utils/hintText';

/** Başlık + adım satırı + açıklama kartı + gezinme düğmeleri için ayrılan yükseklik. */
const RESERVED = 52 + 28 + 150 + 60 + 40;

/**
 * Faz 11.2 — ders: Fikir → Örnek (vurgular "İleri" ile sırayla açılır) → Kural özeti.
 * Örnek, alıştırma verisindeki ilk konumdur ve oyundaki akıllı ipucunun görsel dilini kullanır.
 */
export default function LessonScreen() {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const insets = useSafeAreaInsets();
  const { technique } = useLocalSearchParams<{ technique: string }>();
  const t = isTechnique(technique) ? technique : null;
  const progress = useAcademyStore((s) => s.progress);
  const boardSize = useAcademyBoardSize(RESERVED);
  const [page, setPage] = useState(0);

  const position = t ? positionsFor(t)[0] : undefined;
  const frames = useMemo(() => (t && position ? exampleFrames(position, t) : []), [t, position]);

  if (!t) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
        <ScreenHeader title="Ders" />
        <Text style={[styles.text, { color: colors.onBg }]}>Bu ders bulunamadı.</Text>
      </View>
    );
  }

  const lesson = LESSONS[t];
  // Sayfalar: 0 = Fikir, 1..frames = Örnek kareleri, son = Kural özeti.
  const last = frames.length + 1;
  const card = [styles.card, { backgroundColor: colors.board, borderRadius: radius }];
  const open = isUnlocked(t, starsOf(progress));
  const k = ACADEMY_PATH.indexOf(t);

  let body;
  if (page === 0) {
    body = (
      <View style={card}>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.ink }]}>
          Fikir
        </Text>
        {lesson.idea.map((p, i) => (
          <Text key={i} style={[styles.text, { color: colors.ink }]}>
            {p}
          </Text>
        ))}
      </View>
    );
  } else if (page < last && position) {
    const f = frames[page - 1];
    body = (
      <>
        <View style={styles.center}>
          <AcademyBoard position={position} overlay={f.overlay} size={boardSize} />
        </View>
        <View style={card} accessibilityLiveRegion="polite">
          <Text accessibilityRole="header" style={[styles.heading, { color: colors.ink }]}>
            Örnek · {page}/{frames.length}
          </Text>
          <Text style={[styles.text, { color: colors.ink }]}>{f.caption}</Text>
        </View>
      </>
    );
  } else {
    body = (
      <View style={card}>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.ink }]}>
          Kural özeti
        </Text>
        <Text style={[styles.rule, { color: colors.ink }]}>{lesson.rule}</Text>
        {open ? (
          <View style={styles.actions}>
            <SmallButton
              label="Alıştırmaya geç"
              primary
              onPress={() =>
                router.replace({
                  pathname: '/academy/practice/[technique]',
                  params: { technique: t },
                })
              }
            />
          </View>
        ) : (
          <Text style={[styles.meta, { color: colors.note }]}>
            🔒 Alıştırma, {TECHNIQUE_NAMES[ACADEMY_PATH[k - 1]]} tamamlanınca açılır.
          </Text>
        )}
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
          paddingLeft: insets.left + 12,
          paddingRight: insets.right + 12,
          paddingBottom: insets.bottom + 12,
        },
      ]}
    >
      <ScreenHeader title={TECHNIQUE_NAMES[t]} />
      <View style={styles.dots} accessible accessibilityLabel={`Sayfa ${page + 1} / ${last + 1}`}>
        {Array.from({ length: last + 1 }, (_, i) => (
          <View
            key={i}
            style={[styles.dot, { backgroundColor: i === page ? colors.onBg : colors.bgShadow }]}
          />
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {body}
      </ScrollView>
      <View style={styles.nav}>
        <SmallButton
          label="‹ Geri"
          disabled={page === 0}
          onPress={() => setPage((p) => Math.max(0, p - 1))}
        />
        {page < last ? (
          <SmallButton label="İleri ›" primary onPress={() => setPage((p) => p + 1)} />
        ) : (
          <SmallButton
            label="Bitir"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/academy'))}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { gap: 12, paddingTop: 8, paddingBottom: 12 },
  center: { alignItems: 'center' },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    height: 20,
    alignItems: 'center',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  card: { padding: 16, gap: 8 },
  heading: { fontFamily: fonts.black, fontSize: 17 },
  text: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24 },
  rule: { fontFamily: fonts.black, fontSize: 18, lineHeight: 26 },
  meta: { fontFamily: fonts.bold, fontSize: 14 },
  actions: { flexDirection: 'row', marginTop: 4 },
  nav: { flexDirection: 'row', gap: 10, paddingTop: 8 },
});
