import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Son bilinen sistem ayarı; ekranlar arasında paylaşılır ki ilk karede yanlış değer olmasın. */
let current = false;

/**
 * Sistemde "hareketi azalt" açık mı (Bölüm 9.4). Açıksa tüm animasyonlar kapanır. Ayar uygulama
 * açıkken değişirse anında izlenir.
 */
export function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState(current);
  useEffect(() => {
    let alive = true;
    const update = (v: boolean) => {
      current = v;
      if (alive) setReduced(v);
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then(update)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced;
}
