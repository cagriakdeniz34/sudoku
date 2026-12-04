import AsyncStorage from '@react-native-async-storage/async-storage';

import { KEYS } from '../../src/storage/persist';
import {
  HINTS,
  MISTAKE_LIMIT,
  SAVE_DEBOUNCE_MS,
  flushSave,
  liveElapsed,
  parseGame,
  useGameStore,
  type GameState,
} from '../../src/store/gameStore';
import { useSettingsStore } from '../../src/store/settingsStore';

const store = () => useGameStore.getState();
const game = (): GameState => {
  const g = store().game;
  if (!g) throw new Error('oyun yok');
  return g;
};
const empties = () => game().puzzle.flatMap((v, i) => (v === 0 ? [i] : []));
const wrongDigit = (i: number) => (game().solution[i] % 9) + 1;
const T0 = new Date('2026-12-03T10:00:00Z').getTime();

/** Tüm boşlukları doğru doldurur, sonuncuyu bırakır; kalan hücreyi döner. */
function fillAllButOne(): number {
  const list = empties();
  for (const i of list.slice(0, -1)) {
    store().select(i);
    store().input(game().solution[i]);
  }
  return list[list.length - 1];
}

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  useGameStore.setState({ game: null, runningSince: null, paused: false, history: [] });
  store().newGame('orta', 777);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('süre', () => {
  it('saat yalnızca başlatılınca işler', () => {
    jest.advanceTimersByTime(10_000);
    expect(liveElapsed(store())).toBe(0);
    store().startClock();
    jest.advanceTimersByTime(4_000);
    expect(liveElapsed(store())).toBe(4_000);
    expect(game().elapsedMs).toBe(0); // henüz katlanmadı
    store().tick();
    expect(game().elapsedMs).toBe(4_000);
    expect(liveElapsed(store())).toBe(4_000);
  });

  it('duraklatma süreyi durdurur ve katlar; devam ettirince yeniden işler', () => {
    store().startClock();
    jest.advanceTimersByTime(3_000);
    store().pause();
    expect(store().paused).toBe(true);
    expect(game().elapsedMs).toBe(3_000);
    jest.advanceTimersByTime(60_000);
    expect(liveElapsed(store())).toBe(3_000);
    store().startClock(); // duraklatılmışken başlatılamaz
    expect(store().runningSince).toBeNull();
    store().resume();
    jest.advanceTimersByTime(2_000);
    expect(liveElapsed(store())).toBe(5_000);
  });

  it('ekrandan çıkınca (stopClock) süre katlanır, duraklatma perdesi açılmaz', () => {
    store().startClock();
    jest.advanceTimersByTime(7_500);
    store().stopClock();
    expect(game().elapsedMs).toBe(7_500);
    expect(store().paused).toBe(false);
  });

  it('kazanınca son tick sonrası geçen süre kaybolmaz (Faz 2 notu)', () => {
    store().startClock();
    const last = fillAllButOne();
    jest.advanceTimersByTime(5_000);
    store().tick();
    jest.advanceTimersByTime(3_456); // henüz store'a aktarılmamış süre
    store().select(last);
    store().input(game().solution[last]);
    expect(game().status).toBe('won');
    expect(game().elapsedMs).toBe(8_456);
    expect(store().runningSince).toBeNull();
    jest.advanceTimersByTime(10_000);
    expect(liveElapsed(store())).toBe(8_456);
  });

  it('kaybedince de süre o ana kadar katlanır', () => {
    store().startClock();
    jest.advanceTimersByTime(2_222);
    const i = empties()[0];
    store().select(i);
    for (let k = 0; k < MISTAKE_LIMIT; k++) {
      store().input(((game().solution[i] + k) % 9) + 1);
    }
    expect(game().status).toBe('lost');
    expect(game().elapsedMs).toBe(2_222);
    expect(store().runningSince).toBeNull();
  });
});

describe('kazanma ve kaybetme', () => {
  it(`${MISTAKE_LIMIT}. hatada oyun kaybedilir ve giriş kapanır`, () => {
    const i = empties()[0];
    store().select(i);
    store().input(wrongDigit(i));
    store().input(((game().solution[i] + 1) % 9) + 1);
    expect(game().status).toBe('playing');
    store().input(((game().solution[i] + 2) % 9) + 1);
    expect(game().mistakes).toBe(MISTAKE_LIMIT);
    expect(game().status).toBe('lost');
    const before = game();
    store().erase();
    store().undo();
    store().hint();
    expect(game()).toBe(before);
  });

  it('restartSame aynı bulmacayı sıfırlar', () => {
    const puzzle = game().puzzle;
    const id = game().id;
    store().startClock();
    jest.advanceTimersByTime(5_000);
    const i = empties()[0];
    store().select(i);
    store().input(wrongDigit(i));
    store().restartSame();
    const g = game();
    expect(g.puzzle).toEqual(puzzle);
    expect(g.values).toEqual(puzzle);
    expect(g.id).not.toBe(id);
    expect(g.mistakes).toBe(0);
    expect(g.elapsedMs).toBe(0);
    expect(g.hintsLeft).toBe(HINTS.orta);
    expect(g.status).toBe('playing');
    expect(store().history).toHaveLength(0);
    expect(store().runningSince).toBeNull();
  });
});

describe('akıllı ipucu (Faz 6)', () => {
  /** İki basışlı ipucu: ilk basış açıklar, ikinci yerleştirir. */
  const fullHint = () => {
    store().hint();
    store().hint();
  };

  it('ilk basış açıklar ve hedefi seçer; tablo değişmez, hak panel açılınca düşer', () => {
    const before = game();
    store().hint();
    const info = store().hintInfo!;
    expect(info).not.toBeNull();
    expect(info.text.length).toBeGreaterThan(10);
    expect(store().selected).toBe(info.cell);
    expect(info.digit).toBe(game().solution[info.cell]);
    expect(game().values).toBe(before.values);
    expect(game().hintsLeft).toBe(HINTS.orta - 1);
    expect(game().hintsUsed).toBe(1);
    expect(game().paidHintCell).toBe(info.cell);
  });

  it('"Rakamı yaz" ek hak harcamaz', () => {
    store().hint();
    const { cell, digit } = store().hintInfo!;
    store().hint();
    expect(game().values[cell]).toBe(digit);
    expect(game().hintsLeft).toBe(HINTS.orta - 1);
    expect(game().hintsUsed).toBe(1);
    expect(store().hintInfo).toBeNull();
    expect(game().moves.at(-1)).toMatchObject({ kind: 'ipucu', cell, digit, correct: true });
  });

  it('açık: aç–kapat–aç sınırsız ipucu vermez; aynı hedef tekrar açılınca hak düşmez', () => {
    store().hint();
    const first = store().hintInfo!.cell;
    expect(game().hintsLeft).toBe(HINTS.orta - 1);
    for (let k = 0; k < 5; k++) {
      store().dismissHint();
      expect(store().hintInfo).toBeNull();
      store().hint();
      expect(store().hintInfo!.cell).toBe(first);
    }
    expect(game().hintsLeft).toBe(HINTS.orta - 1);
    expect(game().hintsUsed).toBe(1);
  });

  it('açık: başka hücre seçerek kapatmak hakkı geri vermez', () => {
    store().hint();
    const { cell } = store().hintInfo!;
    store().select(empties().find((i) => i !== cell)!);
    expect(store().hintInfo).toBeNull();
    expect(game().hintsLeft).toBe(HINTS.orta - 1);
    store().hint(); // aynı hedef: yeni hak yok
    expect(store().hintInfo!.cell).toBe(cell);
    expect(game().hintsLeft).toBe(HINTS.orta - 1);
  });

  it('farklı bir ipucu açılınca yeni hak düşer', () => {
    store().hint();
    const { cell, digit } = store().hintInfo!;
    store().dismissHint();
    // Hedefi oyuncu kendisi doldurunca sonraki ipucu başka hücreyi gösterir.
    store().select(cell);
    store().input(digit);
    store().hint();
    expect(store().hintInfo!.cell).not.toBe(cell);
    expect(game().hintsLeft).toBe(HINTS.orta - 2);
    expect(game().hintsUsed).toBe(2);
  });

  it('açık: geri alma hakkı geri vermez ve sayaçları sıfırlamaz', () => {
    store().hint();
    const { cell } = store().hintInfo!;
    store().hint(); // yaz
    store().undo();
    expect(game().values[cell]).toBe(0);
    expect(game().hintsLeft).toBe(HINTS.orta - 1);
    expect(game().hintsUsed).toBe(1);
    // Aynı ipucu yeniden açılır: bilgi zaten görüldüğü için hak düşmez, ama geri de gelmez.
    store().hint();
    expect(store().hintInfo!.cell).toBe(cell);
    expect(game().hintsLeft).toBe(HINTS.orta - 1);
    // Açılıp geri alınıp yeniden açılsa da toplam düşüş tek hak.
    store().undo();
    store().dismissHint();
    store().hint();
    expect(game().hintsLeft).toBe(HINTS.orta - 1);
  });

  it('açık: kenara alınıp geri dönülen (kaydedilip yüklenen) oyunda ödenen hedef korunur', () => {
    store().hint();
    const { cell } = store().hintInfo!;
    const reloaded = parseGame(JSON.parse(JSON.stringify(game())))!;
    expect(reloaded.paidHintCell).toBe(cell);
    expect(reloaded.hintsLeft).toBe(HINTS.orta - 1);
    useGameStore.setState({ game: reloaded, hintInfo: null });
    store().hint();
    expect(game().hintsLeft).toBe(HINTS.orta - 1);
  });

  it('son hak açılınca panelin rakamı hâlâ yazılabilir', () => {
    for (let k = 0; k < HINTS.orta - 1; k++) {
      store().hint();
      store().hint();
    }
    store().hint();
    expect(game().hintsLeft).toBe(0);
    const { cell, digit } = store().hintInfo!;
    store().hint();
    expect(game().values[cell]).toBe(digit);
    expect(game().hintsUsed).toBe(HINTS.orta);
  });

  it('restartSame ödenen ipucunu sıfırlar', () => {
    store().hint();
    store().restartSame();
    expect(game().paidHintCell).toBeUndefined();
    expect(game().hintsLeft).toBe(HINTS.orta);
  });

  it('yanlış rakamlar ve eksik notlar mantığı yanıltmaz', () => {
    // Her boş hücreye yanlış bir not koy (doğru rakam yok) ve bir hücreye yanlış rakam yaz.
    const list = empties();
    store().toggleNoteMode();
    for (const i of list.slice(1)) {
      store().select(i);
      store().input(wrongDigit(i));
    }
    store().toggleNoteMode();
    store().select(list[0]);
    store().input(wrongDigit(list[0]));
    store().hint();
    const { cell, digit } = store().hintInfo!;
    expect(digit).toBe(game().solution[cell]);
  });

  it('hak bitince çalışmaz: açıklama da gösterilmez, hedef hücre seçilmez', () => {
    // Açıklama hedef hücreyi ve rakamı söylediği için hak yokken gösterilmesi sınırsız
    // ipucu demek olurdu.
    for (let k = 0; k < HINTS.orta; k++) fullHint();
    expect(game().hintsLeft).toBe(0);
    const before = game();
    store().select(null);
    store().hint();
    store().hint();
    expect(store().hintInfo).toBeNull();
    expect(store().selected).toBeNull();
    expect(game()).toBe(before);
    store().undo();
    expect(game().hintsLeft).toBe(0);
    expect(game().hintsUsed).toBe(HINTS.orta);
  });

  it('son hücreyi ipucuyla doldurmak oyunu kazandırır', () => {
    const last = fillAllButOne();
    store().hint();
    expect(store().hintInfo!.cell).toBe(last);
    store().hint();
    expect(game().status).toBe('won');
  });
});

describe('otomatik not', () => {
  it('boş hücrelere geçerli adayları yazar ve oyunu yardımlı işaretler; doğru rakam hep adaydır', () => {
    const i = empties()[0];
    store().select(i);
    store().input(wrongDigit(i)); // yanlış rakam aday hesabını bozmamalı
    store().autoNotes();
    const g = game();
    expect(g.assisted).toBe(true);
    for (let k = 0; k < 81; k++) {
      if (g.values[k] === 0) expect(g.notes[k] & (1 << g.solution[k])).not.toBe(0);
      else expect(g.notes[k]).toBe(0);
    }
    store().undo();
    expect(game().assisted).toBe(true); // geri almak yardımlı bayrağını kaldırmaz
  });
});

describe('kalıcılık', () => {
  const saved = async () => {
    const raw = await AsyncStorage.getItem(KEYS.game);
    return raw ? (JSON.parse(raw) as GameState) : null;
  };

  it('değişiklikler 300 ms debounce ile kaydedilir', async () => {
    await jest.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS);
    const i = empties()[0];
    store().select(i);
    store().toggleNoteMode();
    store().input(4);
    store().input(6);
    expect((await saved())?.notes[i]).toBe(0);
    await jest.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS);
    expect((await saved())?.notes[i]).toBe((1 << 4) | (1 << 6));
  });

  it('flushSave beklemeden yazar; yeniden yükleme oyunu, notları ve süreyi geri getirir', async () => {
    const i = empties()[0];
    store().startClock();
    jest.advanceTimersByTime(12_000);
    store().select(i);
    store().toggleNoteMode();
    store().input(2);
    store().pause();
    await flushSave();
    const before = game();

    useGameStore.setState({ game: null, runningSince: null, paused: false, history: [] });
    await store().loadSaved();
    expect(game()).toEqual(before);
    expect(game().elapsedMs).toBe(12_000);
    expect(game().notes[i]).toBe(1 << 2);
    expect(store().paused).toBe(false);
    expect(store().history).toHaveLength(0);
  });

  it('biten oyun kayıttan silinir', async () => {
    await flushSave();
    expect(await saved()).not.toBeNull();
    const last = fillAllButOne();
    store().select(last);
    store().input(game().solution[last]);
    await flushSave();
    expect(await saved()).toBeNull();
  });

  it('bozuk kayıt yok sayılır', async () => {
    const g = game();
    expect(parseGame(g)).toEqual(g);
    expect(parseGame({ ...g, values: [1, 2, 3] })).toBeNull();
    expect(parseGame({ ...g, status: 'won' })).toBeNull();
    expect(parseGame(null)).toBeNull();

    await AsyncStorage.setItem(KEYS.game, '{bozuk');
    useGameStore.setState({ game: null });
    await store().loadSaved();
    expect(store().game).toBeNull();
  });
});

// Bu dosya tahtayı elle sonuna kadar doldurup kazanmayı sınar; otomatik bitirme
// (__tests__/store/autoFinish.test.ts) burada kapalı. Üstteki beforeEach'lerden sonra çalışır.
beforeEach(() => {
  useSettingsStore.setState({ autoFinish: false });
});
