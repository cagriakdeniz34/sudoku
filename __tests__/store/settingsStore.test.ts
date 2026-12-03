import AsyncStorage from '@react-native-async-storage/async-storage';

import { KEYS } from '../../src/storage/persist';
import { DEFAULT_SETTINGS, parseSettings, useSettingsStore } from '../../src/store/settingsStore';
import { getPalette, resolveDark } from '../../src/theme/colors';
import { THEMES } from '../../src/theme/palettes';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock fabrikası
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(async () => {
  await AsyncStorage.clear();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS, hydrated: false });
});

describe('settingsStore', () => {
  it('varsayılan: lavanta + sistem', () => {
    expect(DEFAULT_SETTINGS).toEqual({ themeId: 'lavanta', appearance: 'sistem' });
  });

  it('kayıt yoksa varsayılanlarla yüklenir', async () => {
    await useSettingsStore.getState().load();
    const s = useSettingsStore.getState();
    expect(s.hydrated).toBe(true);
    expect(s.themeId).toBe('lavanta');
  });

  it('seçim kaydedilir ve yeniden yüklenir', async () => {
    useSettingsStore.getState().setTheme('kum');
    useSettingsStore.getState().setAppearance('koyu');
    await flush();
    expect(JSON.parse((await AsyncStorage.getItem(KEYS.settings))!)).toEqual({
      themeId: 'kum',
      appearance: 'koyu',
    });
    useSettingsStore.setState({ ...DEFAULT_SETTINGS, hydrated: false });
    await useSettingsStore.getState().load();
    expect(useSettingsStore.getState()).toMatchObject({ themeId: 'kum', appearance: 'koyu' });
  });

  it('bozuk veri çökertmez, varsayılana döner', async () => {
    await AsyncStorage.setItem(KEYS.settings, '{bozuk');
    await useSettingsStore.getState().load();
    expect(useSettingsStore.getState()).toMatchObject(DEFAULT_SETTINGS);
    expect(parseSettings({ themeId: 'mor', appearance: 'açık' })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ themeId: 'adacayi', appearance: 'acik' })).toEqual({
      themeId: 'adacayi',
      appearance: 'acik',
    });
  });
});

describe('görünüm çözümleme', () => {
  it('sistem telefonu izler, açık/koyu sabitler', () => {
    expect(resolveDark('sistem', 'dark')).toBe(true);
    expect(resolveDark('sistem', 'light')).toBe(false);
    expect(resolveDark('sistem', null)).toBe(false);
    expect(resolveDark('acik', 'dark')).toBe(false);
    expect(resolveDark('koyu', 'light')).toBe(true);
  });

  it('durum çubuğu: klasik açık ve tüm koyular light, soft açıklar dark', () => {
    expect(getPalette('klasik', false).statusBar).toBe('light');
    for (const id of ['lavanta', 'adacayi', 'kum'] as const) {
      expect(getPalette(id, false).statusBar).toBe('dark');
    }
    for (const t of Object.values(THEMES)) expect(t.dark.statusBar).toBe('light');
  });
});
