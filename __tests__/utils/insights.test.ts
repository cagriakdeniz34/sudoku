import { TECHNIQUE_NAMES } from '../../src/utils/hintText';
import { longestStall, replayGame } from '../../src/utils/gameReplay';
import {
  buildReport,
  cleanSolveInsight,
  flowInsight,
  hardestSelfInsight,
  hintInsight,
  lostInsight,
  mistakeInsight,
  stallInsight,
  type InsightContext,
} from '../../src/utils/insights';
import { analyzePuzzle, order, playGame, puzzleOf, type Plan } from '../helpers/analysis';

const zor = puzzleOf('zor', 1);
const analysis = analyzePuzzle(zor.puzzle);
const cells = order(zor.puzzle);
const hardest = analysis.hardest!;

function ctx(plan: Plan = {}): InsightContext {
  const game = playGame(zor, plan);
  const replay = replayGame(game);
  return { game, analysis, replay, stall: longestStall(replay) };
}

/** Belirli bir tekniğe eşlenen hücreler. */
const cellsWith = (t: string) => cells.filter((c) => analysis.cellTechnique[c] === t);

describe('içgörü şablonları (Faz 10.3)', () => {
  it('temiz çözüm: ipucusuz ve hatasız, en zor teknik adıyla', () => {
    expect(cleanSolveInsight(ctx())).toBe(
      `Bu bulmacayı hiç ipucu kullanmadan, en zor tekniği (${TECHNIQUE_NAMES[hardest]}) de bularak çözdün.`,
    );
    expect(cleanSolveInsight(ctx({ hints: [cells[0]] }))).toBeNull();
    expect(cleanSolveInsight(ctx({ mistakes: [cells[0]] }))).toBeNull();
    expect(cleanSolveInsight(ctx({ stopAfter: 3 }))).toBeNull();
  });

  it('temiz çözüm, kolay bulmacada teknik adı vermez', () => {
    const kolay = puzzleOf('kolay', 3);
    const game = playGame(kolay);
    const replay = replayGame(game);
    const a = analyzePuzzle(kolay.puzzle);
    expect(cleanSolveInsight({ game, analysis: a, replay, stall: longestStall(replay) })).toBe(
      'Bu bulmacayı hiç ipucu kullanmadan ve hatasız çözdün.',
    );
  });

  it('takılma: süre aralığı ve büyük ihtimalle gereken teknik', () => {
    const slow = cellsWith(hardest)[0];
    const s = stallInsight(ctx({ waits: { [slow]: 150_000 } }))!;
    expect(s).toMatch(/^En çok \d+:\d\d ile \d+:\d\d arasında takıldın; bu bölüm büyük ihtimalle /);
    expect(s).toContain(TECHNIQUE_NAMES[hardest]);
  });

  it('takılma: temel teknikte "gözden kaçtı" denir', () => {
    const kolay = puzzleOf('kolay', 3);
    const kc = order(kolay.puzzle);
    const game = playGame(kolay, { waits: { [kc[8]]: 150_000 } });
    const replay = replayGame(game);
    const a = analyzePuzzle(kolay.puzzle);
    const s = stallInsight({ game, analysis: a, replay, stall: longestStall(replay) })!;
    expect(s).toMatch(/takıldın; o noktada büyük ihtimalle bir tek aday gözden kaçtı\.$/);
  });

  it('takılma: kısa veya ortalamaya yakın duraksamada cümle yok', () => {
    expect(stallInsight(ctx())).toBeNull();
    expect(stallInsight(ctx({ waits: { [cells[3]]: 9_000 } }))).toBeNull();
  });

  it('hatalar: çoğunluk tekniği, tek hata için ayrı cümle', () => {
    const singles = cellsWith('hiddenSingle');
    expect(mistakeInsight(ctx({ mistakes: singles.slice(0, 3) }))).toBe(
      'Hatalarının çoğu gizli tek gereken hücrelerdeydi.',
    );
    expect(mistakeInsight(ctx({ mistakes: [singles[0]] }))).toBe(
      'Yaptığın hata gizli tek gereken bir hücredeydi.',
    );
    expect(mistakeInsight(ctx())).toBeNull();
  });

  it('hatalar dağınıksa genelleme yapılmaz', () => {
    const kinds = [...new Set(cells.map((c) => analysis.cellTechnique[c]))];
    const spread = kinds.slice(0, 3).map((t) => cellsWith(t!)[0]);
    if (spread.length === 3) expect(mistakeInsight(ctx({ mistakes: spread }))).toBeNull();
  });

  it('ipuçları: kullanıldığı yerlerin tekniği', () => {
    const h = cellsWith(hardest)[0];
    expect(hintInsight(ctx({ hints: [h] }))).toBe(
      `İpucunu büyük ihtimalle ${TECHNIQUE_NAMES[hardest]} gereken bir yerde kullandın.`,
    );
    const singles = cellsWith('hiddenSingle').slice(0, 2);
    expect(hintInsight(ctx({ hints: singles }))).toBe(
      'İpuçlarını çoğunlukla gizli tek gereken yerlerde kullandın.',
    );
    expect(hintInsight(ctx())).toBeNull();
  });

  it('en zor adımları kendi bulma', () => {
    const n = cellsWith(hardest).length;
    expect(hardestSelfInsight(ctx({ hints: [cellsWith('hiddenSingle')[0]] }))).toBe(
      `${TECHNIQUE_NAMES[hardest]} gereken ${n === 1 ? 'adımı' : 'adımları'} ipucusuz ve hatasız buldun.`,
    );
    expect(hardestSelfInsight(ctx({ hints: [cellsWith(hardest)[0]] }))).toBeNull();
  });

  it('kaybedilen oyun: bulmacanın zor kısmı', () => {
    expect(lostInsight(ctx({ stopAfter: 10 }))).toBe(
      `Bu bulmacanın en zor kısmı büyük ihtimalle ${TECHNIQUE_NAMES[hardest]} gerektiriyordu.`,
    );
    expect(lostInsight(ctx())).toBeNull();
    // Kolay bulmacada "en zor kısım" denmez.
    const kolay = puzzleOf('kolay', 3);
    const game = playGame(kolay, { stopAfter: 5 });
    const replay = replayGame(game);
    expect(
      lostInsight({ game, analysis: analyzePuzzle(kolay.puzzle), replay, stall: null }),
    ).toBeNull();
  });

  it('genel akış cümlesi', () => {
    expect(flowInsight(ctx())).toMatch(/^Bu bulmacanın hücreleri çoğunlukla .+ ile çözülüyor\.$/);
  });

  it('X-Wing gibi özel adlar cümle içinde korunur, diğerleri küçük harfle yazılır', () => {
    const s = lostInsight(ctx({ stopAfter: 1 }))!;
    const n = TECHNIQUE_NAMES[hardest];
    expect(s).toContain(/^[A-Z]{1,2}-|^Swordfish$/.test(n) ? n : n.toLocaleLowerCase('tr'));
  });
});

describe('rapor', () => {
  it('her zaman 2–3 cümle, tekrarsız; kısa ve uzun oyunda', () => {
    const plans: Plan[] = [
      {},
      { mistakes: cells.slice(0, 2), hints: [cells[5]] },
      { waits: { [cells[20]]: 300_000 } },
      { stopAfter: 4 },
      { waits: Object.fromEntries(cells.map((c) => [c, 600])) }, // bir dakikadan kısa
    ];
    for (const plan of plans) {
      const r = buildReport(playGame(zor, plan), analysis);
      expect(r.insights.length).toBeGreaterThanOrEqual(2);
      expect(r.insights.length).toBeLessThanOrEqual(3);
      expect(new Set(r.insights).size).toBe(r.insights.length);
      for (const s of r.insights) expect(s).toMatch(/^[A-ZÇĞİÖŞÜ].*\.$/);
    }
  });

  it('çipler zordan kolaya, sayıları çözüm yolundaki adımlarla aynı', () => {
    const r = buildReport(playGame(zor), analysis);
    expect(r.chips[0].technique).toBe(hardest);
    const sum = r.chips.reduce((n, c) => n + c.count, 0);
    expect(sum).toBe(Object.values(analysis.counts).reduce((n, c) => n + c!, 0));
  });
});
