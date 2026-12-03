import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { useGameStore, type GameState } from '../store/gameStore';
import { useSettingsStore } from '../store/settingsStore';
import { useStatsStore, weeklyFor } from '../store/statsStore';
import { useColors, type Palette } from '../theme/colors';
import { fonts } from '../theme/typography';
import {
  OUTCOME_TEXT,
  compareDuel,
  inviteText,
  rematchText,
  resultLine,
  weeklyShareText,
  type DuelResult,
} from '../utils/duel';
import { formatTime } from '../utils/format';
import { SHARE_TOAST, shareText } from '../utils/share';
import { useToast } from '../utils/useToast';
import { AnalysisSection } from './AnalysisSection';
import { BottomSheet } from './BottomSheet';
import { NamePrompt } from './NamePrompt';
import { SheetButton } from './SheetButton';

interface Props {
  mistakeLimit: number | null;
  onNewGame: () => void;
  onRetry: () => void;
  onMenu: () => void;
}

type ShareKind = 'davet' | 'rovans' | 'haftalik';

const resultOf = (g: GameState): DuelResult => ({
  timeMs: g.elapsedMs,
  mistakes: g.mistakes,
  hints: g.hintsUsed,
});

/** Düello karşılaştırma kartı (Faz 9.5): iki satır, kazanan vurgulu. */
function DuelCard({ game, name, colors }: { game: GameState; name: string; colors: Palette }) {
  const duel = game.duel!;
  const me = resultOf(game);
  const outcome = compareDuel({ ...me, won: game.status === 'won' }, duel);
  const rows: { who: string; line: string; winner: boolean }[] = [
    {
      who: name || 'Sen',
      line: game.status === 'won' ? resultLine(me) : 'Hata hakkı doldu',
      winner: outcome === 'kazandin',
    },
    { who: duel.name ?? 'Rakip', line: resultLine(duel), winner: outcome === 'kaybettin' },
  ];
  return (
    <View style={styles.card}>
      {rows.map((r) => (
        <View
          key={r.who + r.line}
          accessible
          accessibilityLabel={`${r.who}: ${r.line}${r.winner ? ', kazanan' : ''}`}
          style={[styles.cardRow, { backgroundColor: r.winner ? colors.selected : colors.peer }]}
        >
          <Text
            numberOfLines={1}
            style={[styles.cardWho, { color: r.winner ? colors.selectedInk : colors.ink }]}
          >
            {r.winner ? '🏆 ' : ''}
            {r.who}
          </Text>
          <Text style={[styles.cardLine, { color: r.winner ? colors.selectedInk : colors.ink }]}>
            {r.line}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Bölüm 8.3 — kazanma / kaybetme alt sayfası; düello ve haftalık turnuva eklemeleriyle (Faz 9). */
export function ResultSheet({ mistakeLimit, onNewGame, onRetry, onMenu }: Props) {
  const colors = useColors();
  const game = useGameStore((s) => s.game);
  const newRecord = useGameStore((s) => s.newRecord);
  const dailyStreak = useStatsStore((s) => s.stats.daily.currentStreak);
  const weekly = useStatsStore((s) =>
    game?.mode === 'weekly' && game.weekKey ? weeklyFor(s.stats, game.weekKey) : null,
  );
  const nickname = useSettingsStore((s) => s.nickname);
  const nicknameAsked = useSettingsStore((s) => s.nicknameAsked);
  const setNickname = useSettingsStore((s) => s.setNickname);
  const [asking, setAsking] = useState<ShareKind | null>(null);
  const [toast, showToast] = useToast();
  const { height } = useWindowDimensions();

  const status = game?.status;
  const visible = status === 'won' || status === 'lost';
  const won = status === 'won';
  const mode = game?.mode;
  const duel = game?.duel;

  const share = async (kind: ShareKind, name: string | null) => {
    if (!game?.code) return;
    const me = resultOf(game);
    let text: string;
    if (kind === 'rovans' && duel) text = rematchText(game.difficulty, game.code, me, name, duel);
    else if (kind === 'haftalik' && game.weekKey && weekly?.best)
      text = weeklyShareText(game.weekKey, game.code, weekly.best, name);
    else text = inviteText(game.difficulty, game.code, me, name);
    showToast(SHARE_TOAST[await shareText(text)]);
  };

  /** İlk paylaşımda takma ad bir kez sorulur. */
  const startShare = (kind: ShareKind) => {
    if (!nicknameAsked) setAsking(kind);
    else void share(kind, nickname || null);
  };

  const onName = (name: string | null) => {
    const kind = asking!;
    setNickname(name ?? '');
    setAsking(null);
    void share(kind, name);
  };

  const rows: [string, string][] = game
    ? [
        ['Süre', formatTime(game.elapsedMs)],
        ['Hata', mistakeLimit ? `${game.mistakes}/${mistakeLimit}` : String(game.mistakes)],
        ['İpucu', String(game.hintsUsed)],
      ]
    : [];

  const outcome = game && duel ? compareDuel({ ...resultOf(game), won }, duel) : null;
  const title = outcome ? OUTCOME_TEXT[outcome] : won ? 'Tebrikler!' : 'Oyun bitti';
  const lostLine = mistakeLimit ? `${mistakeLimit} hata hakkın doldu.` : 'Hata hakkın doldu.';
  let subtitle = won ? 'Bulmacayı çözdün.' : lostLine;
  if (won && mode === 'daily') subtitle = `Günlük bulmacayı çözdün. Günlük seri: ${dailyStreak}`;
  if (mode === 'weekly') subtitle = won ? `Haftalık turnuva · ${game?.weekKey}` : lostLine;
  if (duel) subtitle = won ? 'Düello bitti.' : lostLine;

  // Paylaşım: kodlu her kazanılan oyun düelloya davet edilebilir; düello oyununda "Rövanş",
  // haftalıkta en iyi sonuç kartı.
  const canInvite = won && !!game?.code && !duel && mode !== 'weekly';
  const canRematch = won && !!game?.code && !!duel;
  const canWeekly = mode === 'weekly' && !!game?.code && !!weekly?.best;

  return (
    <BottomSheet visible={visible} onRequestClose={onMenu} dismissOnBackdrop={false}>
      {asking ? (
        <NamePrompt initial={nickname} onDone={onName} />
      ) : (
        <>
          <ScrollView
            style={{ maxHeight: Math.max(240, height * 0.82 - 260) }}
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
          >
            <View accessibilityLiveRegion="polite" style={styles.header}>
              <Text
                style={[
                  styles.title,
                  { color: won && outcome !== 'kaybettin' ? colors.user : colors.error },
                ]}
              >
                {title}
              </Text>
              <Text style={[styles.subtitle, { color: colors.note }]}>{subtitle}</Text>
            </View>
            {won && newRecord ? (
              <View style={[styles.record, { backgroundColor: colors.selected }]}>
                <Text style={[styles.recordText, { color: colors.selectedInk }]}>
                  🏆 Yeni kişisel rekor!
                </Text>
              </View>
            ) : null}
            {won && game?.assisted && mode === 'normal' ? (
              <Text style={[styles.assisted, { color: colors.note }]}>
                Otomatik not kullanıldığı için bu oyun rekora girmez.
              </Text>
            ) : null}
            {game && duel ? (
              <DuelCard game={game} name={nickname} colors={colors} />
            ) : (
              <View style={[styles.stats, { backgroundColor: colors.peer }]}>
                {rows.map(([label, value]) => (
                  <View
                    key={label}
                    style={styles.stat}
                    accessible
                    accessibilityLabel={`${label} ${value}`}
                  >
                    <Text style={[styles.statValue, { color: colors.ink }]}>{value}</Text>
                    <Text style={[styles.statLabel, { color: colors.note }]}>{label}</Text>
                  </View>
                ))}
              </View>
            )}
            {mode === 'weekly' ? (
              <Text style={[styles.assisted, { color: colors.note }]}>
                {weekly?.best
                  ? `Bu haftaki en iyin: ${resultLine(weekly.best)} · ${weekly.attempts} deneme`
                  : `Henüz çözülmüş deneme yok · ${weekly?.attempts ?? 0} deneme`}
                {'\n'}Hafta boyunca istediğin kadar deneyebilirsin.
              </Text>
            ) : null}
            {game ? <AnalysisSection game={game} colors={colors} /> : null}
          </ScrollView>
          {toast ? (
            <Text accessibilityLiveRegion="polite" style={[styles.toast, { color: colors.user }]}>
              {toast}
            </Text>
          ) : null}
          <View style={styles.buttons}>
            {canInvite ? (
              <SheetButton label="Düelloya davet et ⚔️" onPress={() => startShare('davet')} />
            ) : null}
            {canRematch ? (
              <SheetButton label="Rövanş ⚔️" onPress={() => startShare('rovans')} />
            ) : null}
            {canWeekly ? (
              <SheetButton label="Sonucu paylaş 🏆" onPress={() => startShare('haftalik')} />
            ) : null}
            {mode === 'normal' || mode === 'daily' ? (
              won ? (
                <SheetButton
                  label={mode === 'daily' ? 'Yeni oyun' : 'Yeni oyun (aynı zorluk)'}
                  onPress={onNewGame}
                  variant={canInvite ? 'secondary' : 'primary'}
                />
              ) : (
                <>
                  <SheetButton label="Bu bulmacayı tekrar dene" onPress={onRetry} />
                  <SheetButton label="Yeni bulmaca" onPress={onNewGame} variant="secondary" />
                </>
              )
            ) : mode === 'weekly' || !won ? (
              <SheetButton
                label={mode === 'weekly' ? 'Tekrar dene' : 'Bu bulmacayı tekrar dene'}
                onPress={onRetry}
                variant={canWeekly ? 'secondary' : 'primary'}
              />
            ) : null}
            <SheetButton label="Ana menü" onPress={onMenu} variant="secondary" />
          </View>
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: 4 },
  title: { fontFamily: fonts.black, fontSize: 30 },
  subtitle: { fontFamily: fonts.bold, fontSize: 15, textAlign: 'center' },
  stats: { flexDirection: 'row', borderRadius: 16, paddingVertical: 14 },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: fonts.black, fontSize: 22, fontVariant: ['tabular-nums'] },
  statLabel: { fontFamily: fonts.bold, fontSize: 13 },
  buttons: { gap: 10 },
  scroll: { gap: 16 },
  record: { alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14 },
  recordText: { fontFamily: fonts.black, fontSize: 15 },
  assisted: { fontFamily: fonts.bold, fontSize: 13, textAlign: 'center' },
  toast: { fontFamily: fonts.black, fontSize: 15, textAlign: 'center' },
  card: { gap: 8 },
  cardRow: {
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 2,
  },
  cardWho: { fontFamily: fonts.black, fontSize: 16 },
  cardLine: { fontFamily: fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
});
