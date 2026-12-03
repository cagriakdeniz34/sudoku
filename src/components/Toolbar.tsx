import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useGameStore } from '../store/gameStore';
import type { Palette } from '../theme/colors';
import { fonts } from '../theme/typography';

export const TOOLBAR_HEIGHT = 64;

interface ToolProps {
  icon: string;
  label: string;
  onPress?: () => void;
  active?: boolean;
  disabled?: boolean;
  badge?: number;
  colors: Palette;
  accessibilityHint?: string;
}

function Tool({
  icon,
  label,
  onPress,
  active,
  disabled,
  badge,
  colors,
  accessibilityHint,
}: ToolProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled, selected: active }}
      style={({ pressed }) => [
        styles.tool,
        {
          backgroundColor: active ? colors.selected : pressed ? colors.bgShadow : 'transparent',
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      <View>
        <Text
          allowFontScaling={false}
          style={[styles.icon, { color: active ? colors.selectedInk : colors.onBg }]}
        >
          {icon}
        </Text>
        {badge !== undefined ? (
          <View style={[styles.badge, { backgroundColor: colors.selected }]}>
            <Text
              allowFontScaling={false}
              style={[styles.badgeText, { color: colors.selectedInk }]}
            >
              {badge}
            </Text>
          </View>
        ) : null}
      </View>
      <Text
        allowFontScaling={false}
        style={[styles.label, { color: active ? colors.selectedInk : colors.onBg }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

interface ToolbarProps {
  colors: Palette;
  /** Ayarlarda "Otomatik not" açıksa beşinci düğme gösterilir (Bölüm 4.5). */
  showAutoNotes?: boolean;
}

export function Toolbar({ colors, showAutoNotes = false }: ToolbarProps) {
  const undo = useGameStore((s) => s.undo);
  const erase = useGameStore((s) => s.erase);
  const toggleNoteMode = useGameStore((s) => s.toggleNoteMode);
  const noteMode = useGameStore((s) => s.noteMode);
  const canUndo = useGameStore((s) => s.history.length > 0);
  const hint = useGameStore((s) => s.hint);
  const hintsLeft = useGameStore((s) => s.game?.hintsLeft ?? 0);
  const paused = useGameStore((s) => s.paused);
  const autoNotes = useGameStore((s) => s.autoNotes);

  return (
    <View style={styles.row}>
      <Tool icon="↶" label="Geri al" onPress={undo} disabled={!canUndo || paused} colors={colors} />
      <Tool icon="⌫" label="Sil" onPress={erase} colors={colors} />
      <Tool
        icon="✎"
        label={noteMode ? 'Not: açık' : 'Not'}
        onPress={toggleNoteMode}
        active={noteMode}
        colors={colors}
      />
      <Tool
        icon="💡"
        label="İpucu"
        onPress={() => hint()}
        // Hak bitse de açıklama açılabilir; yalnızca rakam yazılamaz.
        disabled={paused}
        badge={hintsLeft}
        colors={colors}
        accessibilityHint={`${hintsLeft} ipucu hakkı`}
      />
      {showAutoNotes ? (
        <Tool
          icon="✎✎"
          label="Oto not"
          onPress={autoNotes}
          disabled={paused}
          colors={colors}
          accessibilityHint="Tüm boş hücrelere adayları yazar; oyun yardımlı sayılır"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', height: TOOLBAR_HEIGHT, gap: 6 },
  tool: { flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 24, fontFamily: fonts.bold, textAlign: 'center' },
  label: { fontSize: 12, fontFamily: fonts.bold, marginTop: 2 },
  badge: {
    position: 'absolute',
    top: -4,
    right: -14,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { fontSize: 11, fontFamily: fonts.black },
});
