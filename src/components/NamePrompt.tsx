import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useColors, useThemeStyle } from '../theme/colors';
import { fonts } from '../theme/typography';
import { MAX_NAME } from '../utils/duel';
import { SheetButton } from './SheetButton';

interface Props {
  initial?: string;
  /** Kaydet: girilen ad (boşsa null); Adsız: null. */
  onDone: (name: string | null) => void;
}

/**
 * Takma ad sorusu (Faz 9.5): ilk düello davetinde bir kez sorulur, sonra Ayarlar'dan
 * değiştirilir. Alt sayfanın içinde gösterilir (iç içe pencere açılmaz).
 */
export function NamePrompt({ initial = '', onDone }: Props) {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const [name, setName] = useState(initial);
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
        Takma adın
      </Text>
      <Text style={[styles.text, { color: colors.note }]}>
        Paylaştığın sonuçta görünür. İstersen boş bırak; Ayarlar’dan değiştirebilirsin.
      </Text>
      <TextInput
        value={name}
        onChangeText={setName}
        maxLength={MAX_NAME}
        autoFocus
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={() => onDone(name.trim() || null)}
        placeholder="ör. Çağrı"
        placeholderTextColor={colors.note}
        accessibilityLabel="Takma ad"
        style={[
          styles.input,
          { color: colors.ink, backgroundColor: colors.peer, borderRadius: radius },
        ]}
      />
      <SheetButton label="Kaydet ve paylaş" onPress={() => onDone(name.trim() || null)} />
      <SheetButton label="Adsız paylaş" variant="secondary" onPress={() => onDone(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  title: { fontFamily: fonts.black, fontSize: 22, textAlign: 'center' },
  text: { fontFamily: fonts.bold, fontSize: 15, textAlign: 'center' },
  input: { fontFamily: fonts.bold, fontSize: 18, minHeight: 50, paddingHorizontal: 16 },
});
