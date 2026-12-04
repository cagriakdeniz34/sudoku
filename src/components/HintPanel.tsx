import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useGameStore } from '../store/gameStore';
import type { Palette, ThemeStyle } from '../theme/colors';
import { fonts } from '../theme/typography';

/** Yazı ölçüleri: açıklama en az 16 pt, rahat satır aralığı (telefonda okunurluk). */
const TEXT_SIZE = 16;
const LINE_HEIGHT = 24;
const PAD = 14;
const SPACING = 10;
const HEADER = 36;
const BUTTON = 50;

/** Panelin en küçük yüksekliği: başlık + 3 satır metin + düğme. Oyun ekranı tahtanın altında
 * en az bu kadar yer ayırır; böylece panel açılınca tahta küçülmez. */
export const HINT_PANEL_MIN = PAD * 2 + HEADER + SPACING * 2 + LINE_HEIGHT * 3 + BUTTON;

interface Props {
  /** Panelin büyüyebileceği en fazla yükseklik; metin bunu aşarsa metin alanı kayar. */
  maxHeight: number;
  colors: Palette;
  themeStyle: ThemeStyle;
}

/**
 * Akıllı ipucu açıklaması (Faz 6). Araç çubuğu ve tuş takımının yerini alır: tekniği anlatır,
 * başlığa dokununca tekniğin akademi dersi açılır (Faz 11.5), "Rakamı yaz" ikinci basışa karşılık
 * gelir (hak burada düşer), "Kapat" ipucunu iptal eder.
 * Panel açıkken tahtada "neden" gösterilir: hedef hücre, engelleyen rakamlar, ✕ hücreleri ve
 * aday eleyen tekniklerde notlardaki desen/silinecek adaylar (Board). Yükseklik metne göre
 * HINT_PANEL_MIN ile maxHeight arasında değişir; yazı küçültülmez.
 */
export function HintPanel({ maxHeight, colors, themeStyle }: Props) {
  const info = useGameStore((s) => s.hintInfo);
  const hintsLeft = useGameStore((s) => s.game?.hintsLeft ?? 0);
  const hint = useGameStore((s) => s.hint);
  const dismiss = useGameStore((s) => s.dismissHint);
  if (!info) return null;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.panel,
        {
          minHeight: HINT_PANEL_MIN,
          maxHeight,
          backgroundColor: colors.board,
          borderRadius: themeStyle.radius,
        },
      ]}
    >
      <View style={styles.header}>
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/academy/lesson/[technique]',
              params: { technique: info.technique },
            })
          }
          accessibilityRole="link"
          accessibilityLabel={`${info.title}. Dersi aç`}
          accessibilityHint="Akademide bu tekniğin dersini açar"
          style={({ pressed }) => [styles.badgeButton, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text
            style={[styles.badge, { backgroundColor: colors.same, color: colors.ink }]}
            numberOfLines={1}
          >
            💡 {info.title} ›
          </Text>
        </Pressable>
        <Pressable
          onPress={dismiss}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="İpucunu kapat"
          style={styles.close}
        >
          <Text style={[styles.closeText, { color: colors.note }]}>✕</Text>
        </Pressable>
      </View>
      <ScrollView style={styles.textBox} showsVerticalScrollIndicator alwaysBounceVertical={false}>
        <Text style={[styles.text, { color: colors.ink }]}>{info.text}</Text>
      </ScrollView>
      <Pressable
        onPress={() => hint()}
        accessibilityRole="button"
        accessibilityLabel={`Rakamı yaz, ${hintsLeft} ipucu hakkından biri kullanılır`}
        style={({ pressed }) => [
          styles.place,
          {
            backgroundColor: colors.selected,
            borderRadius: themeStyle.radius,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <Text style={[styles.placeText, { color: colors.selectedInk }]} numberOfLines={1}>
          Rakamı yaz ({info.digit}) · kalan hak {hintsLeft}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: PAD, gap: SPACING },
  header: {
    height: HEADER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgeButton: { flexShrink: 1, minHeight: 44, justifyContent: 'center' },
  badge: {
    fontFamily: fonts.black,
    fontSize: 15,
    lineHeight: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    overflow: 'hidden',
  },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontFamily: fonts.black, fontSize: 20 },
  // Metin alanı içeriği kadar büyür; panel maxHeight'a dayanınca küçülüp kayar.
  textBox: { flexGrow: 1, flexShrink: 1 },
  text: { fontFamily: fonts.bold, fontSize: TEXT_SIZE, lineHeight: LINE_HEIGHT },
  place: {
    minHeight: BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  placeText: { fontFamily: fonts.black, fontSize: 17 },
});
