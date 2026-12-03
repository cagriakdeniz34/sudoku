import { StyleSheet, Text, View } from 'react-native';

import { useGameStore } from '../store/gameStore';
import { useColors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { codeShareText } from '../utils/duel';
import { DIFFICULTY_LABELS } from '../utils/format';
import { SHARE_TOAST, copyText, shareText } from '../utils/share';
import { useToast } from '../utils/useToast';
import { BottomSheet } from './BottomSheet';
import { SheetButton } from './SheetButton';

interface Props {
  visible: boolean;
  onClose: () => void;
}

/** Faz 9.3 — oyunun bulmaca kodu: göster, kopyala, paylaş. */
export function CodeSheet({ visible, onClose }: Props) {
  const colors = useColors();
  const code = useGameStore((s) => s.game?.code);
  const difficulty = useGameStore((s) => s.game?.difficulty);
  const [toast, showToast] = useToast();

  const copy = async () => {
    if (code) showToast((await copyText(code)) ? 'Kod kopyalandı' : 'Kopyalanamadı');
  };
  const share = async () => {
    if (code && difficulty)
      showToast(SHARE_TOAST[await shareText(codeShareText(difficulty, code))]);
  };

  return (
    <BottomSheet visible={visible} onRequestClose={onClose}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
        Bulmaca kodu
      </Text>
      {code && difficulty ? (
        <>
          <View style={[styles.codeBox, { backgroundColor: colors.peer }]}>
            <Text
              selectable
              accessibilityLabel={`Kod ${code.split('').join(' ')}`}
              style={[styles.code, { color: colors.ink }]}
            >
              {code}
            </Text>
            <Text style={[styles.note, { color: colors.note }]}>
              {DIFFICULTY_LABELS[difficulty]} · Bu kodla herkes aynı bulmacayı açar.
            </Text>
          </View>
          <View style={styles.buttons}>
            <SheetButton label="Kopyala" onPress={copy} />
            <SheetButton label="Paylaş" onPress={share} variant="secondary" />
          </View>
        </>
      ) : (
        <Text style={[styles.text, { color: colors.ink }]}>
          Bu bulmacanın kodu yok. Simetri kapalıyken üretilen bulmacaların ve uygulamanın eski
          sürümünde başlatılan oyunların kodu olmaz.
        </Text>
      )}
      {toast ? (
        <Text accessibilityLiveRegion="polite" style={[styles.toast, { color: colors.user }]}>
          {toast}
        </Text>
      ) : null}
      <SheetButton label="Kapat" onPress={onClose} variant="secondary" />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.black, fontSize: 22, textAlign: 'center' },
  codeBox: { borderRadius: 16, paddingVertical: 16, alignItems: 'center', gap: 4 },
  code: { fontFamily: fonts.black, fontSize: 34, letterSpacing: 2, fontVariant: ['tabular-nums'] },
  note: { fontFamily: fonts.bold, fontSize: 14, textAlign: 'center', paddingHorizontal: 12 },
  text: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 23 },
  buttons: { gap: 10 },
  toast: { fontFamily: fonts.black, fontSize: 15, textAlign: 'center' },
});
