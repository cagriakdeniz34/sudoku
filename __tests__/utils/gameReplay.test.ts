import { longestStall, placementWaits, replayGame } from '../../src/utils/gameReplay';
import { order, playGame, puzzleOf } from '../helpers/analysis';

const p = puzzleOf('orta', 31);
const empties = p.puzzle.filter((v) => v === 0).length;

describe('hamle kaydını oynatma', () => {
  it('düzgün çözülen oyunda seri boş hücre sayısına ulaşır', () => {
    const r = replayGame(playGame(p));
    expect(r.empties).toBe(empties);
    expect(r.series.at(-1)!.count).toBe(empties);
    expect(r.series).toHaveLength(empties + 1);
    expect(r.cells.filter((c) => c.correctAt !== null)).toHaveLength(empties);
  });

  it('hata, ipucu, silme ve geri alma hücre durumunu doğru izler', () => {
    const [a, b] = order(p.puzzle);
    const g = playGame(p, { mistakes: [a], hints: [b] });
    const r = replayGame(g);
    expect(r.cells[a].mistakes).toBe(1);
    expect(r.cells[b].byHint).toBe(true);
    // Doğru rakamı silip geri almak: önce düşer, sonra geri gelir.
    const end = g.elapsedMs;
    const r2 = replayGame({
      ...g,
      moves: [
        ...g.moves,
        { t: end + 1, cell: a, kind: 'sil' },
        { t: end + 2, cell: a, kind: 'geri', digit: p.solution[a], correct: true },
      ],
    });
    expect(r2.series.at(-2)!.count).toBe(empties - 1);
    expect(r2.series.at(-1)!.count).toBe(empties);
    expect(r2.cells[a].correctAt).toBe(end + 2);
  });

  it('verilen hücrelere ve -1 hücreli hamlelere dokunulmaz', () => {
    const given = p.puzzle.findIndex((v) => v !== 0);
    const r = replayGame({
      ...playGame(p, { stopAfter: 0 }),
      moves: [
        { t: 1, cell: given, kind: 'yaz', digit: 1, correct: false },
        { t: 2, cell: -1, kind: 'geri' },
      ],
    });
    expect(r.series).toHaveLength(1);
  });

  it('bekleme süreleri ve en uzun duraksama', () => {
    const cells = order(p.puzzle);
    const slow = cells[10];
    const g = playGame(p, { waits: { [slow]: 90_000 } });
    const r = replayGame(g);
    const waits = placementWaits(r);
    expect(waits.find((w) => w.cell === slow)!.wait).toBe(90_000);
    const stall = longestStall(r)!;
    expect(stall.cell).toBe(slow);
    expect(stall.to - stall.from).toBe(90_000);
  });

  it('son yerleştirmeden sonra uzun süre geçtiyse duraksama oyunun sonundadır', () => {
    const g = playGame(p, { stopAfter: 5 });
    const r = replayGame({ ...g, elapsedMs: g.elapsedMs + 120_000 });
    expect(longestStall(r)).toMatchObject({ cell: null, to: g.elapsedMs + 120_000 });
  });
});
