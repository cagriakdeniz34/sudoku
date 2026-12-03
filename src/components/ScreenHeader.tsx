import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme/colors';
import { fonts } from '../theme/typography';

/** Alt ekranlar (Ayarlar, İstatistikler) için geri oklu başlık. */
export function ScreenHeader({ title }: { title: string }) {
  const colors = useColors();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={styles.row}>
      <Pressable
        onPress={back}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Geri"
        style={styles.back}
      >
        <Text style={[styles.arrow, { color: colors.onBg }]}>‹</Text>
      </Pressable>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.onBg }]}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', height: 52, gap: 4 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 36, fontFamily: fonts.bold, lineHeight: 40 },
  title: { fontSize: 24, fontFamily: fonts.black },
});
