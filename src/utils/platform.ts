import { Alert, Platform } from 'react-native';

/**
 * Web sürümü (Faz 8). Web'de çalışmayan özellikler burada tek noktadan devre dışı kalır:
 * titreşim yok, React Native'in Alert'i web'de hiçbir şey yapmadığı için onaylar tarayıcının
 * confirm penceresiyle sorulur, geniş ekranda uygulama telefon genişliğinde bir sütunda ortalanır.
 */
export const IS_WEB = Platform.OS === 'web';

/** Web'de uygulama sütununun en fazla genişliği (masaüstünde tahta aşırı büyümesin). */
export const WEB_MAX_WIDTH = 560;

/** Ekran genişliğinden uygulama sütununun genişliği. */
export const frameWidth = (windowWidth: number): number =>
  IS_WEB ? Math.min(windowWidth, WEB_MAX_WIDTH) : windowWidth;

/** Titreşim destekleniyor mu (web'de kapalı; ayar da gizlenir). */
export const HAPTICS_SUPPORTED = !IS_WEB;

interface ConfirmOptions {
  title: string;
  message: string;
  confirmText: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

/** Onay sorusu: mobilde Alert, web'de tarayıcının confirm penceresi. */
export function confirmAction({
  title,
  message,
  confirmText,
  cancelText = 'Vazgeç',
  destructive = false,
  onConfirm,
}: ConfirmOptions): void {
  if (IS_WEB) {
    const ask = (globalThis as { confirm?: (text: string) => boolean }).confirm;
    if (ask?.(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: cancelText, style: 'cancel' },
    { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}
