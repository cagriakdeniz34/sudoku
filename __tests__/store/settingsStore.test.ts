import AsyncStorage from '@react-native-async-storage/async-storage';

import { KEYS } from '../../src/storage/persist';
import {
  DEFAULT_SETTINGS,
  effectiveMistakeLimit,
  parseSettings,
  useSettingsStore,
} from '../../src/store/settingsStore';
import { getPalette, resolveDark } from '../../src/theme/colors';
import { THEMES } from '../../src/theme/palettes';

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(async () => {
  await AsyncStorage.clear();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS, hydrated: false });
});

describe('settingsStore', () => {
  it('varsayılanlar Bölüm 11 ile aynı', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      mistakeLimit: 3,
      showMistakes: true,
      highlightSameDigits: true,
      highlightPeers: true,
      autoRemoveNotes: true,
      autoNotes: false,
      autoFinish: true,
      hideCompletedDigits: true,
      showTimer: true,
      haptics: true,
      sound: false,
      themeId: 'lavanta',
      appearance: 'sistem',
      symmetricPuzzles: true,
      nickname: '',
      nicknameAsked: false,
    });
  });

  it('takma ad (Faz 9.5): temizlenir, en fazla 16 karakter; kaydedince "soruldu" işaretlenir', () => {
    expect(parseSettings({ nickname: '  Çağrı  ' }).nickname).toBe('Çağrı');
    expect(parseSettings({ nickname: 'x'.repeat(30) }).nickname).toHaveLength(16);
    expect(parseSettings({ nickname: 7 }).nickname).toBe('');
    useSettingsStore.getState().setNickname('  Ali ');
    expect(useSettingsStore.getState()).toMatchObject({ nickname: 'Ali', nicknameAsked: true });
    useSettingsStore.getState().setNickname('');
    expect(useSettingsStore.getState()).toMatchObject({ nickname: '', nicknameAsked: true });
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
      ...DEFAULT_SETTINGS,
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
      ...DEFAULT_SETTINGS,
      themeId: 'adacayi',
      appearance: 'acik',
    });
  });

  it('tüm ayarlar kaydedilir; geçersiz alanlar tek tek varsayılana döner', async () => {
    const st = useSettingsStore.getState();
    st.set('mistakeLimit', 'yok');
    st.set('haptics', false);
    st.set('showTimer', false);
    await flush();
    useSettingsStore.setState({ ...DEFAULT_SETTINGS, hydrated: false });
    await useSettingsStore.getState().load();
    expect(useSettingsStore.getState()).toMatchObject({
      mistakeLimit: 'yok',
      haptics: false,
      showTimer: false,
      showMistakes: true,
    });
    expect(parseSettings({ mistakeLimit: 4, haptics: 'evet', sound: true })).toEqual({
      ...DEFAULT_SETTINGS,
      sound: true,
    });
  });

  it('geçerli hata sınırı: yok veya hatalar gizliyse null', () => {
    expect(effectiveMistakeLimit({ mistakeLimit: 5, showMistakes: true })).toBe(5);
    expect(effectiveMistakeLimit({ mistakeLimit: 'yok', showMistakes: true })).toBeNull();
    expect(effectiveMistakeLimit({ mistakeLimit: 3, showMistakes: false })).toBeNull();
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
