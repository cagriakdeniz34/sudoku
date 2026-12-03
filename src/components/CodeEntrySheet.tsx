import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatCodeInput } from '../engine';
import { openPuzzleCode } from '../store/codeFlow';
import { savedCode, useGameStore } from '../store/gameStore';
import { useColors, useThemeStyle } from '../theme/colors';
import { fonts } from '../theme/typography';
import { formatTime } from '../utils/format';
import { BottomSheet } from './BottomSheet';
import { SheetButton } from './SheetButton';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Oyun açıldı: oyun ekranına geç. */
  onOpened: () => void;
}

/** Faz 9.4 — "Kodla oyna": kod alanı (XXX-XXX-XXX maskesi) ve süren kodlu oyuna devam. */
export function CodeEntrySheet({ visible, onClose, onOpened }: Props) {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const current = useGameStore(savedCode);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setError(null);
    onClose();
  };

  const play = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await openPuzzleCode(text);
    setBusy(false);
    if (!r.ok) {
      setError(r.message);
      return;
    }
    setText('');
    onOpened();
  };

  const resume = () => {
    useGameStore.getState().resumeCode();
    onOpened();
  };

  return (
    <BottomSheet visible={visible} onRequestClose={close}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
        Kodla oyna
      </Text>
      {current?.code ? (
        <SheetButton
          label={`Devam et · ${current.code} · ${formatTime(current.elapsedMs)}`}
          onPress={resume}
          variant="secondary"
        />
      ) : null}
      <Text style={[styles.text, { color: colors.note }]}>
        Arkadaşının paylaştığı kodu yaz; aynı bulmacayı açarsın.
      </Text>
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(formatCodeInput(t));
          setError(null);
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={11}
        placeholder="XXX-XXX-XXX"
        placeholderTextColor={colors.note}
        returnKeyType="go"
        onSubmitEditing={play}
        editable={!busy}
        accessibilityLabel="Bulmaca kodu"
        accessibilityHint="9 karakter; tireler kendiliğinden eklenir"
        style={[
          styles.input,
          { color: colors.ink, backgroundColor: colors.peer, borderRadius: radius },
        ]}
      />
      {error ? (
        <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: colors.error }]}>
          {error}
        </Text>
      ) : null}
      {busy ? (
        <View style={styles.busy} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.user} />
          <Text style={[styles.text, { color: colors.note }]}>Bulmaca hazırlanıyor…</Text>
        </View>
      ) : (
        <SheetButton label="Oyna" onPress={play} />
      )}
      <SheetButton label="Vazgeç" variant="secondary" onPress={close} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.black, fontSize: 22, textAlign: 'center' },
  text: { fontFamily: fonts.bold, fontSize: 15, textAlign: 'center' },
  input: {
    fontFamily: fonts.black,
    fontSize: 26,
    letterSpacing: 2,
    minHeight: 56,
    paddingHorizontal: 16,
    textAlign: 'center',
  },
  error: { fontFamily: fonts.bold, fontSize: 15, textAlign: 'center' },
  busy: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 50,
  },
});
