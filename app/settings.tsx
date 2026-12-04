import Constants from 'expo-constants';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '../src/components/ScreenHeader';
import { ThemePicker } from '../src/components/ThemePicker';
import { useSettingsStore, type MistakeLimit, type Settings } from '../src/store/settingsStore';
import { useColors, useThemeStyle } from '../src/theme/colors';
import { fonts } from '../src/theme/typography';
import { MAX_NAME } from '../src/utils/duel';
import { HAPTICS_SUPPORTED } from '../src/utils/platform';

type BoolKey = {
  [K in keyof Settings]: Settings[K] extends boolean ? K : never;
}[keyof Settings];

const LIMITS: { id: MistakeLimit; label: string }[] = [
  { id: 3, label: '3' },
  { id: 5, label: '5' },
  { id: 'yok', label: 'Yok' },
];

function Group({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  const { radius } = useThemeStyle();
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[styles.groupTitle, { color: colors.onBg }]}>
        {title}
      </Text>
      <View style={[styles.card, { backgroundColor: colors.board, borderRadius: radius }]}>
        {children}
      </View>
    </View>
  );
}

function Row({
  label,
  hint,
  disabled,
  children,
  last,
}: {
  label: string;
  hint?: string;
  disabled?: boolean;
  children: ReactNode;
  last?: boolean;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.row,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
        { opacity: disabled ? 0.5 : 1 },
      ]}
    >
      <View style={styles.rowText}>
        <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
        {hint ? <Text style={[styles.hint, { color: colors.note }]}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Toggle({
  k,
  label,
  hint,
  disabled,
  last,
}: {
  k: BoolKey;
  label: string;
  hint?: string;
  disabled?: boolean;
  last?: boolean;
}) {
  const colors = useColors();
  const value = useSettingsStore((s) => s[k]);
  const set = useSettingsStore((s) => s.set);
  return (
    <Row label={label} hint={hint} disabled={disabled} last={last}>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={(v) => set(k, v)}
        accessibilityLabel={label}
        trackColor={{ false: colors.line, true: colors.user }}
        thumbColor={colors.board}
        ios_backgroundColor={colors.line}
      />
    </Row>
  );
}

function MistakeLimitRow() {
  const colors = useColors();
  const limit = useSettingsStore((s) => s.mistakeLimit);
  const showMistakes = useSettingsStore((s) => s.showMistakes);
  const set = useSettingsStore((s) => s.set);
  return (
    <Row
      label="Hata sınırı"
      hint={showMistakes ? 'Bu kadar hatada oyun biter' : 'Hatalar gizliyken devre dışı'}
      disabled={!showMistakes}
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Hata sınırı"
        style={[styles.segments, { backgroundColor: colors.peer }]}
      >
        {LIMITS.map((l) => {
          const active = l.id === limit;
          return (
            <Pressable
              key={l.label}
              disabled={!showMistakes}
              onPress={() => set('mistakeLimit', l.id)}
              accessibilityRole="radio"
              accessibilityLabel={l.id === 'yok' ? 'Sınır yok' : `${l.label} hata`}
              accessibilityState={{ checked: active, disabled: !showMistakes }}
              style={[styles.segment, active && { backgroundColor: colors.selected }]}
            >
              <Text
                style={[styles.segmentText, { color: active ? colors.selectedInk : colors.ink }]}
              >
                {l.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Row>
  );
}

/** Faz 9.5 — düello ve turnuva paylaşımlarındaki takma ad (çıkınca kaydedilir). */
function NicknameRow() {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const stored = useSettingsStore((s) => s.nickname);
  const setNickname = useSettingsStore((s) => s.setNickname);
  const [value, setValue] = useState(stored);
  return (
    <Row label="Takma ad" hint="Düello ve turnuva paylaşımlarında görünür" last>
      <TextInput
        value={value}
        onChangeText={setValue}
        onEndEditing={() => setNickname(value)}
        onBlur={() => setNickname(value)}
        maxLength={MAX_NAME}
        autoCorrect={false}
        placeholder="Adsız"
        placeholderTextColor={colors.note}
        accessibilityLabel="Takma ad"
        style={[
          styles.nameInput,
          { color: colors.ink, backgroundColor: colors.peer, borderRadius: radius / 1.5 },
        ]}
      />
    </Row>
  );
}

/** Bölüm 8.5 ve 11 — gruplu ayarlar listesi. */
export default function SettingsScreen() {
  const colors = useColors();
  const { radius } = useThemeStyle();
  const insets = useSafeAreaInsets();
  const showMistakes = useSettingsStore((s) => s.showMistakes);
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.bg,
          paddingTop: insets.top,
          paddingLeft: insets.left + 12,
          paddingRight: insets.right + 12,
        },
      ]}
    >
      <ScreenHeader title="Ayarlar" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Group title="Oyun">
          <Toggle
            k="showMistakes"
            label="Hataları göster"
            hint={showMistakes ? undefined : 'Yanlışlar oyun sonuna kadar işaretlenmez'}
          />
          <MistakeLimitRow />
          <Toggle k="showTimer" label="Süreyi göster" hint="Süre arka planda yine tutulur" />
          <Toggle
            k="symmetricPuzzles"
            label="Simetrik bulmacalar"
            hint="Yeni oyunlarda geçerli"
            last
          />
        </Group>

        <Group title="Yardımlar">
          <Toggle k="highlightSameDigits" label="Eş rakamları vurgula" />
          <Toggle k="highlightPeers" label="Satır/sütun/kutu vurgula" />
          <Toggle k="autoRemoveNotes" label="Notları otomatik temizle" />
          <Toggle
            k="autoNotes"
            label="Otomatik not"
            hint="Araç çubuğuna düğme ekler; kullanılan oyun yardımlı sayılır ve rekora girmez"
          />
          <Toggle
            k="autoFinish"
            label="Otomatik bitir"
            hint="9 veya daha az boş hücre kalınca ve yanlış yokken kalanlar kendiliğinden dolar"
          />
          <Toggle
            k="hideCompletedDigits"
            label="Tamamlanan rakamları gizle"
            hint="Tuş takımında"
            last
          />
        </Group>

        <Group title={HAPTICS_SUPPORTED ? 'Ses ve titreşim' : 'Ses'}>
          {HAPTICS_SUPPORTED ? <Toggle k="haptics" label="Titreşim" /> : null}
          <Toggle k="sound" label="Ses" hint="Yakında" disabled last />
        </Group>

        <Group title="Düello">
          <NicknameRow />
        </Group>

        <View style={styles.group}>
          <View
            style={[
              styles.card,
              styles.themeCard,
              { backgroundColor: colors.board, borderRadius: radius },
            ]}
          >
            <ThemePicker />
          </View>
        </View>

        <Text style={[styles.version, { color: colors.onBg }]}>Sürüm {version}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  nameInput: {
    fontFamily: fonts.bold,
    fontSize: 16,
    minWidth: 130,
    minHeight: 40,
    paddingHorizontal: 12,
  },
  screen: { flex: 1 },
  content: { gap: 20, paddingTop: 8 },
  group: { gap: 8 },
  groupTitle: { fontFamily: fonts.black, fontSize: 15, marginLeft: 4, opacity: 0.85 },
  card: { paddingHorizontal: 16 },
  themeCard: { paddingVertical: 16 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 8, gap: 12 },
  rowText: { flex: 1, gap: 2 },
  label: { fontFamily: fonts.bold, fontSize: 16 },
  hint: { fontFamily: fonts.semiBold, fontSize: 13 },
  segments: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  segment: {
    minWidth: 44,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingHorizontal: 8,
  },
  segmentText: { fontFamily: fonts.bold, fontSize: 15 },
  version: { fontFamily: fonts.bold, fontSize: 13, textAlign: 'center', opacity: 0.7 },
});
