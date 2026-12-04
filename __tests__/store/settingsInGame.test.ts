import AsyncStorage from '@react-native-async-storage/async-storage';

import { PEERS } from '../../src/engine';
import { hasNote, noteBit, useGameStore, type GameState } from '../../src/store/gameStore';
import { DEFAULT_SETTINGS, useSettingsStore } from '../../src/store/settingsStore';
import { detectFeedback } from '../../src/utils/feedback';

const store = () => useGameStore.getState();
const settings = () => useSettingsStore.getState();
const game = (): GameState => {
  const g = store().game;
  if (!g) throw new Error('oyun yok');
  return g;
};
const empties = () => game().puzzle.flatMap((v, i) => (v === 0 ? [i] : []));
const wrong = (i: number, k = 0) => ((game().solution[i] + k) % 9) + 1;

/** i hücresine k farklı yanlış rakam girer. */
function makeMistakes(i: number, count: number) {
  store().select(i);
  for (let k = 0; k < count; k++) store().input(wrong(i, k));
}

beforeEach(async () => {
  await AsyncStorage.clear();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS, hydrated: true });
  useGameStore.setState({ game: null, runningSince: null, paused: false, history: [] });
  store().newGame('orta', 4242);
});

describe('ayarlar oyun mantığına bağlı', () => {
  it('hata sınırı 5: 3. hatada sürer, 5. hatada biter', () => {
    settings().set('mistakeLimit', 5);
    const i = empties()[0];
    makeMistakes(i, 3);
    expect(game().status).toBe('playing');
    makeMistakes(i, 5);
    expect(game().mistakes).toBe(5);
    expect(game().status).toBe('lost');
  });

  it('hata sınırı yok: oyun hatayla bitmez', () => {
    settings().set('mistakeLimit', 'yok');
    makeMistakes(empties()[0], 8);
    expect(game().mistakes).toBe(8);
    expect(game().status).toBe('playing');
  });

  it('hatalar gizliyken sınır devre dışı ama hatalar sayılır', () => {
    settings().set('showMistakes', false);
    makeMistakes(empties()[0], 6);
    expect(game().mistakes).toBe(6);
    expect(game().status).toBe('playing');
  });

  it('sınır oyun ortasında düşürülürse zararsız hamle oyunu bitirmez, yeni hata bitirir', () => {
    settings().set('mistakeLimit', 5);
    const [a, b] = empties();
    makeMistakes(a, 4);
    settings().set('mistakeLimit', 3);
    store().select(b);
    store().toggleNoteMode();
    store().input(1);
    expect(game().status).toBe('playing');
    store().toggleNoteMode();
    store().input(wrong(b));
    expect(game().status).toBe('lost');
  });

  it('notları otomatik temizle kapalıyken komşu notlar kalır', () => {
    settings().set('autoRemoveNotes', false);
    const i = empties()[0];
    const d = game().solution[i];
    const peer = PEERS[i].find((p) => game().values[p] === 0)!;
    store().select(peer);
    store().toggleNoteMode();
    store().input(d);
    store().toggleNoteMode();
    store().select(i);
    store().input(d);
    expect(hasNote(game().notes[peer], d)).toBe(true);
    expect(game().notes[peer]).toBe(noteBit(d));
  });

  it('simetrik bulmaca ayarı yeni oyuna uygulanır', () => {
    const symmetric = (p: number[]) => p.every((v, i) => (v === 0) === (p[80 - i] === 0));
    store().newGame('orta', 99);
    expect(symmetric(game().puzzle)).toBe(true);
    settings().set('symmetricPuzzles', false);
    let asym = false;
    for (let seed = 1; seed <= 5 && !asym; seed++) {
      store().newGame('orta', seed);
      asym = !symmetric(game().puzzle);
    }
    expect(asym).toBe(true);
  });
});

describe('titreşim olayları (Bölüm 9.5)', () => {
  const snapshot = () => game();

  it('doğru rakam: correct; yanlış: error; hatalar gizliyse nötr', () => {
    const [a, b] = empties();
    let prev = snapshot();
    store().select(a);
    store().input(game().solution[a]);
    expect(detectFeedback(prev, game(), true)).toBe('correct');

    prev = snapshot();
    store().select(b);
    store().input(wrong(b));
    expect(detectFeedback(prev, game(), true)).toBe('error');
    expect(detectFeedback(prev, game(), false)).toBe('select');
  });

  it('grup tamamlanınca group, kazanınca win', () => {
    const list = empties();
    let sawGroup = false;
    for (const i of list.slice(0, -1)) {
      const prev = snapshot();
      store().select(i);
      store().input(game().solution[i]);
      if (detectFeedback(prev, game(), true) === 'group') sawGroup = true;
    }
    expect(sawGroup).toBe(true);
    const last = list[list.length - 1];
    const prev = snapshot();
    store().select(last);
    store().input(game().solution[last]);
    expect(detectFeedback(prev, game(), true)).toBe('win');
  });

  it('not, silme ve geri alma titreşim üretmez', () => {
    const i = empties()[0];
    store().select(i);
    let prev = snapshot();
    store().toggleNoteMode();
    store().input(3);
    expect(detectFeedback(prev, game(), true)).toBeNull();
    prev = snapshot();
    store().undo();
    expect(detectFeedback(prev, game(), true)).toBeNull();
  });
});

// Bu dosya tahtayı elle sonuna kadar doldurup kazanmayı sınar; otomatik bitirme
// (__tests__/store/autoFinish.test.ts) burada kapalı. Üstteki beforeEach'lerden sonra çalışır.
beforeEach(() => {
  useSettingsStore.setState({ autoFinish: false });
});
