import { Pressable, StyleSheet, Text } from 'react-native';

import { useColors, useThemeStyle } from '../theme/colors';
import { fonts } from '../theme/typography';

interface Props {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
}

/** Alt sayfa ve perde düğmesi: birincil = selected zemin, ikincil = peer zemin. */
export function SheetButton({ label, onPress, variant = 'primary' }: Props) {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        {
          borderRadius: radius,
          backgroundColor: primary ? colors.selected : colors.peer,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Text style={[styles.text, { color: primary ? colors.selectedInk : colors.ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center', minHeight: 50, paddingHorizontal: 20 },
  text: { fontFamily: fonts.black, fontSize: 17 },
});
