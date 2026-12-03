import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SheetButton } from '../../src/components/SheetButton';
import { openPuzzleCode } from '../../src/store/codeFlow';
import { useColors } from '../../src/theme/colors';
import { fonts } from '../../src/theme/typography';
import { parseDuelParams } from '../../src/utils/duel';

/**
 * Faz 9.4 — bağlantıyla açma: sudoku://p/K7M2QX4AB (uygulama) ve web'de /sudoku/?p=K7M2QX4AB
 * (ana menü buraya yönlendirir). Düello parametreleri: t (saniye), m, h, n. Bulmaca arayüzü
 * kilitlemeden hazırlanır, sonra oyun ekranı açılır; süren diğer oyunlar kenarda kalır.
 */
export default function PuzzleLinkScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    code: string;
    t?: string;
    m?: string;
    h?: string;
    n?: string;
  }>();
  const [error, setError] = useState<string | null>(null);
  const { code, t, m, h, n } = params;

  useEffect(() => {
    let alive = true;
    void openPuzzleCode(String(code ?? ''), parseDuelParams({ t, m, h, n })).then((r) => {
      if (!alive) return;
      if (r.ok) router.replace('/game');
      else setError(r.message);
    });
    return () => {
      alive = false;
    };
  }, [code, t, m, h, n]);

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.bg, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      {error ? (
        <>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.onBg }]}>
            Bulmaca açılamadı
          </Text>
          <Text accessibilityLiveRegion="assertive" style={[styles.text, { color: colors.onBg }]}>
            {error}
          </Text>
          <View style={styles.button}>
            <SheetButton label="Ana menü" onPress={() => router.replace('/')} />
          </View>
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.onBg} size="large" />
          <Text accessibilityLiveRegion="polite" style={[styles.text, { color: colors.onBg }]}>
            Bulmaca hazırlanıyor…
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  title: { fontFamily: fonts.black, fontSize: 24, textAlign: 'center' },
  text: { fontFamily: fonts.bold, fontSize: 16, textAlign: 'center' },
  button: { width: 240 },
});
