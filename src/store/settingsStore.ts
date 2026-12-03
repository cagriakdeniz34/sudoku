import { create } from 'zustand';

import { KEYS, loadJSON, saveJSON } from '../storage/persist';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_THEME,
  isAppearance,
  isThemeId,
  type Appearance,
  type ThemeId,
} from '../theme/palettes';

/** Kalıcı ayarlar. Faz 4'te Bölüm 11'deki diğer ayarlar buraya eklenecek. */
export interface Settings {
  themeId: ThemeId;
  appearance: Appearance;
}

export const DEFAULT_SETTINGS: Settings = {
  themeId: DEFAULT_THEME,
  appearance: DEFAULT_APPEARANCE,
};

/** Kayıtlı veriyi doğrular; geçersiz alanlar varsayılana döner. */
export function parseSettings(raw: unknown): Settings {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    themeId: isThemeId(o.themeId) ? o.themeId : DEFAULT_SETTINGS.themeId,
    appearance: isAppearance(o.appearance) ? o.appearance : DEFAULT_SETTINGS.appearance,
  };
}

interface SettingsStore extends Settings {
  hydrated: boolean;
  load(): Promise<void>;
  setTheme(id: ThemeId): void;
  setAppearance(a: Appearance): void;
}

export const useSettingsStore = create<SettingsStore>()((set, get) => {
  const persist = () => {
    const { themeId, appearance } = get();
    void saveJSON(KEYS.settings, { themeId, appearance } satisfies Settings);
  };

  return {
    ...DEFAULT_SETTINGS,
    hydrated: false,

    async load() {
      const stored = parseSettings(await loadJSON(KEYS.settings));
      set({ ...stored, hydrated: true });
    },

    setTheme(themeId) {
      set({ themeId });
      persist();
    },

    setAppearance(appearance) {
      set({ appearance });
      persist();
    },
  };
});
