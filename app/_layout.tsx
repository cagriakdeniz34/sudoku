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
import { View } from 'react-native';

import { useAcademyStore } from '../src/store/academyStore';
import { useGameStore } from '../src/store/gameStore';
import { loadPregen } from '../src/store/pregen';
import { useSettingsStore } from '../src/store/settingsStore';
import { useSkillStore } from '../src/store/skillStore';
import { useStatsStore } from '../src/store/statsStore';
import { useColors } from '../src/theme/colors';
import { IS_WEB, WEB_MAX_WIDTH } from '../src/utils/platform';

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
  const skillsLoaded = useSkillStore((s) => s.hydrated);
  const academyLoaded = useAcademyStore((s) => s.hydrated);
  const [gameLoaded, setGameLoaded] = useState(false);
  const colors = useColors();
  const ready =
    (fontsLoaded || !!fontError) &&
    settingsLoaded &&
    statsLoaded &&
    skillsLoaded &&
    academyLoaded &&
    gameLoaded;

  useEffect(() => {
    void useSettingsStore.getState().load();
    void loadPregen();
    // İstatistikler oyun oynanmadan önce yüklenir ki sonuçlar kayıtlı verinin üstüne yazılsın.
    void useStatsStore.getState().load();
    void useSkillStore.getState().load();
    void useAcademyStore.getState().load();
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

  const stack = (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
  );
  return (
    <>
      <StatusBar style={colors.statusBar} />
      {IS_WEB ? (
        // Web: geniş ekranda telefon genişliğinde ortalanmış sütun (bkz. frameWidth).
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={{ flex: 1, width: '100%', maxWidth: WEB_MAX_WIDTH, alignSelf: 'center' }}>
            {stack}
          </View>
        </View>
      ) : (
        stack
      )}
    </>
  );
}
