import AsyncStorage from '@react-native-async-storage/async-storage';

/** Sürümlü AsyncStorage anahtarları (Bölüm 10). */
export const KEYS = {
  game: 'sudoku:v1:game',
  settings: 'sudoku:v1:settings',
  stats: 'sudoku:v1:stats',
  pregen: 'sudoku:v1:pregen',
  /** Süren kodlu / düello oyunu (Faz 9.4). */
  code: 'sudoku:v1:code',
  /** Bu haftanın süren turnuva denemesi (Faz 9.6). */
  weekly: 'sudoku:v1:weekly',
  /** Teknik başına yetenek profili (Faz 10.4). */
  skills: 'sudoku:v1:skills',
  /** Teknik akademisi ilerlemesi (Faz 11). */
  academy: 'sudoku:v1:academy',
} as const;

const DAILY_PREFIX = 'sudoku:v1:daily:';

/** Günlük oyunun anahtarı: `sudoku:v1:daily:<tarih>` (Bölüm 13). */
export const dailyKey = (dateKey: string): string => DAILY_PREFIX + dateKey;
export const isDailyKey = (key: string): boolean => key.startsWith(DAILY_PREFIX);

/** Tüm anahtarlar (hata olursa boş liste). */
export async function listKeys(): Promise<readonly string[]> {
  try {
    return await AsyncStorage.getAllKeys();
  } catch {
    return [];
  }
}

/** JSON okur; anahtar yoksa, okuma hatası veya bozuk veri varsa null döner (uygulama çökmez). */
export async function loadJSON(key: string): Promise<unknown> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw == null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export async function saveJSON(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Yazma hatası oyunu bozmamalı; bir sonraki değişiklikte tekrar denenir.
  }
}

export async function removeKey(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // Silme hatası önemsiz; bir sonraki kayıtta tekrar denenir.
  }
}
