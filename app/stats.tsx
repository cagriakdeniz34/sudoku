import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '../src/components/ScreenHeader';
import { useColors } from '../src/theme/colors';
import { fonts } from '../src/theme/typography';

// İstatistikler — Faz 6'da uygulanacak; şimdilik "yakında" ekranı.
export default function StatsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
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
      <ScreenHeader title="İstatistikler" />
      <View style={styles.body}>
        <Text style={[styles.text, { color: colors.onBg }]}>Yakında</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: fonts.black, fontSize: 22, opacity: 0.8 },
});
