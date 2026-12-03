import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '../theme/colors';
import { useReduceMotion } from '../utils/motion';

interface Props {
  visible: boolean;
  /** Perdeye dokununca veya Android geri tuşunda çağrılır. */
  onRequestClose: () => void;
  /** false ise perdeye dokunmak sayfayı kapatmaz. */
  dismissOnBackdrop?: boolean;
  children: ReactNode;
}

export function BottomSheet({
  visible,
  onRequestClose,
  dismissOnBackdrop = true,
  children,
}: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // Hareketi azalt açıksa sayfa animasyonsuz açılır (Bölüm 9.4).
  const reduceMotion = useReduceMotion();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'slide'}
      statusBarTranslucent
      onRequestClose={onRequestClose}
    >
      <View style={styles.root}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={dismissOnBackdrop ? onRequestClose : undefined}
          accessible={dismissOnBackdrop}
          accessibilityRole="button"
          accessibilityLabel="Kapat"
        >
          {/* Perde: selectedInk her temada koyudur; yarı saydam kullanılır. */}
          <View
            style={[StyleSheet.absoluteFill, styles.scrim, { backgroundColor: colors.selectedInk }]}
          />
        </Pressable>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.board, paddingBottom: insets.bottom + 20 },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.line }]} />
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { opacity: 0.4 },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 16,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2 },
});
