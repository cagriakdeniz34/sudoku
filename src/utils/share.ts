import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';

import { IS_WEB } from './platform';

export type ShareOutcome = 'paylasildi' | 'kopyalandi' | 'iptal' | 'hata';

/** Panoya kopyalar (web ve telefon); hata olursa false. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}

type WebNavigator = { share?: (data: { text: string }) => Promise<void> };

/**
 * Metni paylaşır (Faz 9.5). Telefonda React Native Share; web'de navigator.share, yoksa panoya
 * kopyalanır ve çağıran "Bağlantı kopyalandı" bildirimini gösterir.
 */
export async function shareText(text: string): Promise<ShareOutcome> {
  if (IS_WEB) {
    const nav = (globalThis as { navigator?: WebNavigator }).navigator;
    if (nav?.share) {
      try {
        await nav.share({ text });
        return 'paylasildi';
      } catch (e) {
        // Kullanıcı vazgeçtiyse kopyalamaya düşme.
        if ((e as { name?: string })?.name === 'AbortError') return 'iptal';
      }
    }
    return (await copyText(text)) ? 'kopyalandi' : 'hata';
  }
  try {
    const r = await Share.share({ message: text });
    return r.action === Share.dismissedAction ? 'iptal' : 'paylasildi';
  } catch {
    return (await copyText(text)) ? 'kopyalandi' : 'hata';
  }
}

/** Paylaşım sonucunun oyuncuya gösterilecek kısa metni (yoksa null). */
export const SHARE_TOAST: Record<ShareOutcome, string | null> = {
  paylasildi: null,
  kopyalandi: 'Bağlantı kopyalandı',
  iptal: null,
  hata: 'Paylaşılamadı',
};
