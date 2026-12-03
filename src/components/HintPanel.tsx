import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useGameStore } from '../store/gameStore';
import type { Palette, ThemeStyle } from '../theme/colors';
import { fonts } from '../theme/typography';

interface Props {
  height: number;
  colors: Palette;
  themeStyle: ThemeStyle;
}

/**
 * Akıllı ipucu açıklaması (Faz 6). Araç çubuğu ve tuş takımının yerini alır: tekniği anlatır,
 * "Rakamı yaz" ikinci basışa karşılık gelir (hak burada düşer), "Kapat" ipucunu iptal eder.
 * Hak bitmişse açıklama yine gösterilir; düğme yerine "İpucu hakkın kalmadı" yazar.
 */
export function HintPanel({ height, colors, themeStyle }: Props) {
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
        { height, backgroundColor: colors.board, borderRadius: themeStyle.radius },
      ]}
    >
      <View style={styles.header}>
        <Text style={[styles.badge, { backgroundColor: colors.same, color: colors.ink }]}>
          💡 {info.title}
        </Text>
        <Pressable
          onPress={dismiss}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="İpucunu kapat"
          style={styles.close}
        >
          <Text style={[styles.closeText, { color: colors.note }]}>✕</Text>
        </Pressable>
      </View>
      <Text
        style={[styles.text, { color: colors.ink }]}
        numberOfLines={4}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {info.text}
      </Text>
      {hintsLeft > 0 ? (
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
          <Text style={[styles.placeText, { color: colors.selectedInk }]}>
            Rakamı yaz ({info.digit}) · kalan hak {hintsLeft}
          </Text>
        </Pressable>
      ) : (
        <View
          accessible
          accessibilityLabel="İpucu hakkın kalmadı"
          style={[styles.place, { backgroundColor: colors.peer, borderRadius: themeStyle.radius }]}
        >
          <Text style={[styles.placeText, { color: colors.note }]}>İpucu hakkın kalmadı</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 12, gap: 8, justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: {
    fontFamily: fonts.black,
    fontSize: 13,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: 'hidden',
  },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontFamily: fonts.black, fontSize: 18 },
  text: { flex: 1, fontFamily: fonts.bold, fontSize: 15, lineHeight: 20 },
  place: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  placeText: { fontFamily: fonts.black, fontSize: 15 },
});
