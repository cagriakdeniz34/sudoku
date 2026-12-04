import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LESSONS } from '../../src/academy/lessons';
import { ACADEMY_PATH, isUnlocked, starText } from '../../src/academy/path';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { SmallButton } from '../../src/components/SmallButton';
import type { Technique } from '../../src/engine';
import { starsOf, useAcademyStore } from '../../src/store/academyStore';
import { successRate, useSkillStore, weakTechnique } from '../../src/store/skillStore';
import { useColors, useThemeStyle } from '../../src/theme/colors';
import { fonts } from '../../src/theme/typography';
import { TECHNIQUE_NAMES } from '../../src/utils/hintText';

const openLesson = (t: Technique) =>
  router.push({ pathname: '/academy/lesson/[technique]', params: { technique: t } });
const openPractice = (t: Technique) =>
  router.push({ pathname: '/academy/practice/[technique]', params: { technique: t } });

/** Faz 11.1 — teknik akademisi: yetenek yolu, kilitler, yıldızlar ve önerilen teknik. */
export default function AcademyScreen() {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const insets = useSafeAreaInsets();
  const progress = useAcademyStore((s) => s.progress);
  const skills = useSkillStore((s) => s.skills);
  const weak = weakTechnique(skills);
  const stars = starsOf(progress);
  const card = [styles.card, { backgroundColor: colors.board, borderRadius: radius }];

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.bg,
          paddingTop: insets.top,
          paddingLeft: insets.left + 12,
          paddingRight: insets.right + 12,
        },
      ]}
    >
      <ScreenHeader title="Akademi" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {weak ? (
          <View style={[card, { borderWidth: 2, borderColor: colors.selected }]}>
            <Text style={[styles.kicker, { color: colors.note }]}>Sana önerilen</Text>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
              {TECHNIQUE_NAMES[weak]}
            </Text>
            <Text style={[styles.text, { color: colors.note }]}>
              Oyunlarında en çok zorlandığın teknik bu görünüyor. Kısa bir ders ve üç alıştırma iyi
              gelebilir.
            </Text>
            <View style={styles.actions}>
              <SmallButton label="Ders" onPress={() => openLesson(weak)} />
              <SmallButton label="Alıştır" primary onPress={() => openPractice(weak)} />
            </View>
          </View>
        ) : (
          <Text style={[styles.intro, { color: colors.onBg }]}>
            Teknikler kolaydan zora dizildi. Her teknikte kısa bir ders ve üç alıştırmalık turlar
            var; bir tekniği tamamlayınca sıradaki açılır.
          </Text>
        )}

        {ACADEMY_PATH.map((t, k) => {
          const open = isUnlocked(t, stars);
          const n = stars[t] ?? 0;
          const s = starText(n);
          const skill = skills[t];
          const rate = skill ? successRate(skill) : null;
          const prev = k > 0 ? ACADEMY_PATH[k - 1] : null;
          return (
            <View key={t} style={[card, !open && { opacity: 0.6 }]}>
              <View
                accessible
                accessibilityLabel={`${k + 1}. ${TECHNIQUE_NAMES[t]}. ${LESSONS[t].summary} ${
                  open ? s.label : 'kilitli'
                }${rate !== null ? `, oyunlarda yüzde ${rate} başarı` : ''}`}
              >
                <View style={styles.head}>
                  <Text style={[styles.title, { color: colors.ink }]}>
                    {open ? '' : '🔒 '}
                    {k + 1}. {TECHNIQUE_NAMES[t]}
                  </Text>
                  <Text style={[styles.stars, { color: n ? colors.user : colors.note }]}>
                    {s.text}
                  </Text>
                </View>
                <Text style={[styles.text, { color: colors.note }]}>{LESSONS[t].summary}</Text>
                {rate !== null ? (
                  <Text style={[styles.meta, { color: colors.note }]}>
                    Oyunlarda %{rate} başarı · {skill!.gorulen} hücre
                  </Text>
                ) : null}
              </View>
              {open ? (
                <View style={styles.actions}>
                  <SmallButton
                    label="Ders"
                    a11y={`${TECHNIQUE_NAMES[t]} dersi`}
                    onPress={() => openLesson(t)}
                  />
                  <SmallButton
                    label={n ? 'Yeni tur' : 'Alıştır'}
                    a11y={`${TECHNIQUE_NAMES[t]} alıştırması`}
                    primary
                    onPress={() => openPractice(t)}
                  />
                </View>
              ) : (
                <Text style={[styles.meta, { color: colors.note }]}>
                  {prev ? `${TECHNIQUE_NAMES[prev]} alıştırmasını tamamlayınca açılır.` : ''}
                </Text>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { gap: 12, paddingTop: 12 },
  intro: { fontFamily: fonts.bold, fontSize: 14, textAlign: 'center', paddingHorizontal: 8 },
  card: { padding: 14, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  kicker: { fontFamily: fonts.black, fontSize: 12, textTransform: 'uppercase' },
  title: { fontFamily: fonts.black, fontSize: 17, flexShrink: 1 },
  stars: { fontFamily: fonts.black, fontSize: 18, letterSpacing: 1 },
  text: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20 },
  meta: { fontFamily: fonts.bold, fontSize: 12 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
});
