import AsyncStorage from '@react-native-async-storage/async-storage';

/** Sürümlü AsyncStorage anahtarları (Bölüm 10). */
export const KEYS = {
  game: 'sudoku:v1:game',
  settings: 'sudoku:v1:settings',
  stats: 'sudoku:v1:stats',
  pregen: 'sudoku:v1:pregen',
} as const;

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
