import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

import { useGameStore } from '../store/gameStore';
import { useSettingsStore } from '../store/settingsStore';
import { announcementFor, detectFeedback, lockAnnouncement, type FeedbackEvent } from './feedback';
import { HAPTICS_SUPPORTED } from './platform';

/**
 * Bölüm 9.5 — olay → titreşim türü. Web'de hiç çalışmaz; hata olursa sessizce yutulur (ör.
 * desteklemeyen cihaz).
 */
export function playHaptic(event: FeedbackEvent): void {
  if (!HAPTICS_SUPPORTED || !useSettingsStore.getState().haptics) return;
  let p: Promise<void>;
  switch (event) {
    case 'select':
      p = Haptics.selectionAsync();
      break;
    case 'correct':
      p = Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      break;
    case 'group':
      p = Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      break;
    case 'error':
      p = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      break;
    case 'win':
      p = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      break;
  }
  p.catch(() => {});
}

/**
 * Oyun ekranında store değişikliklerini dinleyip titreşim çalar ve hamlenin sonucunu ekran
 * okuyucuya duyurur (ekran okuyucu kapalıyken ve web'de duyuru etkisizdir).
 */
export function useGameHaptics(): void {
  useEffect(
    () =>
      useGameStore.subscribe((s, prev) => {
        const lock = lockAnnouncement(prev, s);
        if (lock) AccessibilityInfo.announceForAccessibility(lock);
        if (s.notice && s.notice !== prev.notice) {
          AccessibilityInfo.announceForAccessibility(s.notice.text);
        }
        // Otomatik bitirme: hücre başına titreşim ve duyuru yok (başta bir bildirim, sonda kazanma).
        if (s.finishing) return;
        if (s.selected !== prev.selected && s.selected !== null && s.game === prev.game) {
          playHaptic('select');
          return;
        }
        const { showMistakes } = useSettingsStore.getState();
        const event = detectFeedback(prev.game, s.game, showMistakes);
        if (event) playHaptic(event);
        const message = announcementFor(prev.game, s.game, showMistakes);
        if (message) AccessibilityInfo.announceForAccessibility(message);
      }),
    [],
  );
}
