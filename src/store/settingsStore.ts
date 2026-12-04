import { create } from 'zustand';

import { KEYS, loadJSON, saveJSON } from '../storage/persist';
import { sanitizeName } from '../utils/duel';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_THEME,
  isAppearance,
  isThemeId,
  type Appearance,
  type ThemeId,
} from '../theme/palettes';

export type MistakeLimit = 3 | 5 | 'yok';

/** Kalıcı ayarlar (Bölüm 6 ve 11). */
export interface Settings {
  mistakeLimit: MistakeLimit;
  /** false: yanlışlar oyun sonuna kadar kırmızı gösterilmez, hata sınırı devre dışı. */
  showMistakes: boolean;
  highlightSameDigits: boolean;
  highlightPeers: boolean;
  autoRemoveNotes: boolean;
  /** Araç çubuğunda "Oto not" düğmesi (Bölüm 4.5, varsayılan kapalı). */
  autoNotes: boolean;
  /** ≤9 boş hücre kalıp yanlış yokken kalanlar otomatik dolar (varsayılan açık). */
  autoFinish: boolean;
  hideCompletedDigits: boolean;
  showTimer: boolean;
  haptics: boolean;
  sound: boolean;
  themeId: ThemeId;
  appearance: Appearance;
  symmetricPuzzles: boolean;
  /** Düello ve turnuva paylaşımlarındaki takma ad (Faz 9.5; boş = adsız). */
  nickname: string;
  /** Takma ad bir kez soruldu mu (ilk düello davetinde). */
  nicknameAsked: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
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
  themeId: DEFAULT_THEME,
  appearance: DEFAULT_APPEARANCE,
  symmetricPuzzles: true,
  nickname: '',
  nicknameAsked: false,
};

const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[];

const BOOLEAN_KEYS = [
  'showMistakes',
  'highlightSameDigits',
  'highlightPeers',
  'autoRemoveNotes',
  'autoNotes',
  'autoFinish',
  'hideCompletedDigits',
  'showTimer',
  'haptics',
  'sound',
  'symmetricPuzzles',
  'nicknameAsked',
] as const satisfies readonly (keyof Settings)[];

const isMistakeLimit = (v: unknown): v is MistakeLimit => v === 3 || v === 5 || v === 'yok';

/** Kayıtlı veriyi doğrular; geçersiz alanlar varsayılana döner. */
export function parseSettings(raw: unknown): Settings {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out: Settings = {
    ...DEFAULT_SETTINGS,
    mistakeLimit: isMistakeLimit(o.mistakeLimit) ? o.mistakeLimit : DEFAULT_SETTINGS.mistakeLimit,
    themeId: isThemeId(o.themeId) ? o.themeId : DEFAULT_SETTINGS.themeId,
    appearance: isAppearance(o.appearance) ? o.appearance : DEFAULT_SETTINGS.appearance,
    nickname: sanitizeName(o.nickname) ?? '',
  };
  for (const k of BOOLEAN_KEYS) {
    const v = o[k];
    if (typeof v === 'boolean') out[k] = v;
  }
  return out;
}

/** Oyunda geçerli hata sınırı; sınırsızsa veya hatalar gizliyse null. */
export function effectiveMistakeLimit(
  s: Pick<Settings, 'mistakeLimit' | 'showMistakes'>,
): number | null {
  if (!s.showMistakes || s.mistakeLimit === 'yok') return null;
  return s.mistakeLimit;
}

export function pickSettings(s: Settings): Settings {
  const out = {} as Record<keyof Settings, unknown>;
  for (const k of SETTING_KEYS) out[k] = s[k];
  return out as Settings;
}

interface SettingsStore extends Settings {
  hydrated: boolean;
  load(): Promise<void>;
  set<K extends keyof Settings>(key: K, value: Settings[K]): void;
  setTheme(id: ThemeId): void;
  setAppearance(a: Appearance): void;
  /** Takma adı temizleyip kaydeder ve "soruldu" işaretler. */
  setNickname(name: string): void;
}

export const useSettingsStore = create<SettingsStore>()((set, get) => {
  const persist = () => void saveJSON(KEYS.settings, pickSettings(get()));

  return {
    ...DEFAULT_SETTINGS,
    hydrated: false,

    async load() {
      const stored = parseSettings(await loadJSON(KEYS.settings));
      set({ ...stored, hydrated: true });
    },

    set(key, value) {
      set({ [key]: value } as Partial<Settings>);
      persist();
    },

    setTheme(themeId) {
      get().set('themeId', themeId);
    },

    setAppearance(appearance) {
      get().set('appearance', appearance);
    },

    setNickname(name) {
      set({ nickname: sanitizeName(name) ?? '', nicknameAsked: true });
      persist();
    },
  };
});

/** Oyunda geçerli hata sınırını izleyen kanca. */
export function useMistakeLimit(): number | null {
  const mistakeLimit = useSettingsStore((s) => s.mistakeLimit);
  const showMistakes = useSettingsStore((s) => s.showMistakes);
  return effectiveMistakeLimit({ mistakeLimit, showMistakes });
}
