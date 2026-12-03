import {
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
  useFonts,
} from '@expo-google-fonts/nunito';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { useGameStore } from '../src/store/gameStore';
import { loadPregen } from '../src/store/pregen';
import { useSettingsStore } from '../src/store/settingsStore';
import { useStatsStore } from '../src/store/statsStore';
import { useColors } from '../src/theme/colors';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });
  const settingsLoaded = useSettingsStore((s) => s.hydrated);
  const statsLoaded = useStatsStore((s) => s.hydrated);
  const [gameLoaded, setGameLoaded] = useState(false);
  const colors = useColors();
  const ready = (fontsLoaded || !!fontError) && settingsLoaded && statsLoaded && gameLoaded;

  useEffect(() => {
    void useSettingsStore.getState().load();
    void loadPregen();
    // İstatistikler oyun oynanmadan önce yüklenir ki sonuçlar kayıtlı verinin üstüne yazılsın.
    void useStatsStore.getState().load();
    // Kayıtlı oyun yüklenmeden menü çizilmez ki "Devam et" sonradan belirmesin.
    void useGameStore
      .getState()
      .loadSaved()
      .finally(() => setGameLoaded(true));
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // Fontlar, ayarlar ve kayıtlı oyun yüklenene kadar splash açık kalır; yanlış tema bir an bile görünmez.
  if (!ready) return null;

  return (
    <>
      <StatusBar style={colors.statusBar} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </>
  );
}
