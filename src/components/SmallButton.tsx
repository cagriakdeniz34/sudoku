import { Pressable, StyleSheet, Text } from 'react-native';

import { useColors, useThemeStyle } from '../theme/colors';
import { fonts } from '../theme/typography';

/** Kart içi yan yana düğme (akademi ekranları). */
export function SmallButton({
  label,
  onPress,
  primary,
  a11y,
  disabled,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  a11y?: string;
  disabled?: boolean;
}) {
  const colors = useColors();
  const { radius } = useThemeStyle();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      style={({ pressed }) => [
        styles.small,
        {
          backgroundColor: primary ? colors.selected : colors.peer,
          borderRadius: radius,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <Text style={[styles.smallText, { color: primary ? colors.selectedInk : colors.ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  small: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  smallText: { fontFamily: fonts.black, fontSize: 15, textAlign: 'center' },
});
