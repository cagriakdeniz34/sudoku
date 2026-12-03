import AsyncStorage from '@react-native-async-storage/async-storage';

import { KEYS } from '../../src/storage/persist';
import {
  MIN_SEEN,
  applyGame,
  parseSkills,
  successRate,
  useSkillStore,
  weakTechnique,
  type Skills,
} from '../../src/store/skillStore';
import { analyzePuzzle, order, playGame, puzzleOf } from '../helpers/analysis';

const zor = puzzleOf('zor', 1);
const analysis = analyzePuzzle(zor.puzzle);
const cells = order(zor.puzzle);
const empties = zor.puzzle.filter((v) => v === 0).length;
const total = (s: Skills) => Object.values(s).reduce((n, k) => n + k!.gorulen, 0);

const skill = (gorulen: number, hata = 0, ipucu = 0, ortSure = 5_000) => ({
  gorulen,
  hata,
  ipucu,
  ortSure,
  sureSayi: gorulen - ipucu,
});

describe('yetenek profili (Faz 10.4)', () => {
  it('çözülen oyunda her boş hücre bir kez sayılır', () => {
    const s = applyGame({}, playGame(zor), analysis);
    expect(total(s)).toBe(empties);
    expect(s[analysis.hardest!]!.gorulen).toBeGreaterThan(0);
  });

  it('hata, ipucu ve ortalama süre işlenir', () => {
    const single = cells.find((c) => analysis.cellTechnique[c] === 'hiddenSingle')!;
    const s = applyGame({}, playGame(zor, { mistakes: [single], hints: [cells[0]] }), analysis);
    expect(s.hiddenSingle!.hata).toBe(1);
    const t0 = analysis.cellTechnique[cells[0]]!;
    expect(s[t0]!.ipucu).toBe(1);
    // İpucuyla gelen hücre süre ortalamasına girmez.
    expect(s[t0]!.sureSayi).toBe(s[t0]!.gorulen - 1);
    expect(s.hiddenSingle!.ortSure).toBe(5_000);
  });

  it('kaybedilen oyunda yalnızca uğraşılan hücreler sayılır; ikinci oyun üstüne eklenir', () => {
    const s1 = applyGame({}, playGame(zor, { stopAfter: 10 }), analysis);
    expect(total(s1)).toBe(10);
    const s2 = applyGame(s1, playGame(zor), analysis);
    expect(total(s2)).toBe(10 + empties);
  });

  it('süren veya hamle kaydı olmayan oyun profili değiştirmez', () => {
    const prev: Skills = { xWing: skill(3) };
    expect(applyGame(prev, { ...playGame(zor), status: 'playing' }, analysis)).toBe(prev);
    expect(applyGame(prev, { ...playGame(zor), moves: [] }, analysis)).toBe(prev);
  });

  it('başarı oranı: ipucusuz ve hatasız çözülenlerin payı', () => {
    expect(successRate(skill(10))).toBe(100);
    expect(successRate(skill(10, 3, 1))).toBe(70);
    expect(successRate(skill(4, 4, 4))).toBe(0);
  });

  it('zayıf teknik: yeterli veri yoksa null', () => {
    expect(weakTechnique({})).toBeNull();
    expect(weakTechnique({ hiddenSingle: skill(50), xWing: skill(MIN_SEEN - 1, 4) })).toBeNull();
  });

  it('zayıf teknik: hata oranı ve süre puanı en kötü olan', () => {
    const base = { hiddenSingle: skill(80, 2), nakedPair: skill(10, 1) };
    expect(weakTechnique({ ...base, xWing: skill(6, 3, 1) })).toBe('xWing');
    // Hatasız ama çok yavaş teknik de zayıf sayılır.
    expect(weakTechnique({ ...base, pointing: skill(8, 0, 0, 60_000) })).toBe('pointing');
    // 5'ten az görülen teknik aday değildir.
    expect(weakTechnique({ ...base, xWing: skill(4, 4) })).toBe('nakedPair');
  });

  it('kayıt doğrulanır; bozuk alanlar düzeltilir', () => {
    expect(parseSkills(null)).toEqual({});
    expect(
      parseSkills({
        xWing: { gorulen: 3, hata: 9, ipucu: -1, ortSure: 'a', sureSayi: 2 },
        uydurma: { gorulen: 3 },
        nakedPair: { gorulen: 0 },
      }),
    ).toEqual({ xWing: { gorulen: 3, hata: 3, ipucu: 0, ortSure: 0, sureSayi: 2 } });
  });

  it('store: biten oyunu işler, kaydeder, yükler ve sıfırlar', async () => {
    await AsyncStorage.clear();
    useSkillStore.setState({ skills: {}, hydrated: false });
    useSkillStore.getState().recordGame(playGame(zor));
    expect(total(useSkillStore.getState().skills)).toBe(empties);
    const saved = useSkillStore.getState().skills;
    await new Promise<void>((r) => setImmediate(() => r()));
    expect(JSON.parse((await AsyncStorage.getItem(KEYS.skills))!)).toEqual(saved);
    useSkillStore.setState({ skills: {} });
    await useSkillStore.getState().load();
    expect(useSkillStore.getState().skills).toEqual(saved);
    expect(useSkillStore.getState().hydrated).toBe(true);
    useSkillStore.getState().reset();
    expect(useSkillStore.getState().skills).toEqual({});
  });
});
