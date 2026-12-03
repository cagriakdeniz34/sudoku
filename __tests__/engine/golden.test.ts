/**
 * ALTIN TESTLER (Faz 9.1) — bulmaca kodu, günlük ve haftalık bulmaca aynı tohumun her zaman aynı
 * bulmacayı vermesine dayanır. Bu dizgeler bilerek elle yazılmıştır (snapshot değil).
 *
 * Bu testlerden biri kırılırsa ASLA sadece yeni çıktıya göre güncelleme. İki seçenek var:
 *   1. Üreticideki/grader'daki değişikliği geri al.
 *   2. GENERATOR_VERSION'ı (src/engine/version.ts) artır, eski sürümün üretim yolunu
 *      `seededPuzzle` içinde koru ve buraya yeni sürüm için ayrı dizgeler ekle.
 * Aksi halde paylaşılmış bütün kodlar ve geçmiş günlük bulmacalar sessizce başka bulmaca açar.
 */
import {
  GENERATOR_VERSION,
  decodeCode,
  encodeCode,
  grade,
  seededPuzzle,
  type Difficulty,
} from '../../src/engine';
import { dailyPuzzle } from '../../src/utils/daily';
import { weeklyPuzzle } from '../../src/utils/weekly';

/**
 * Sürüm 1: zorluk başına 5 sabit tohum → 81 karakterlik bulmaca (0 = boş). Sürüm 1 = simetrik,
 * `exact` üretim (zor tohum 1, sınırlı denemede en yakın sonuca düşecek tohumlardan biridir).
 */
const V1: Record<Difficulty, [number, string][]> = {
  kolay: [
    [1, '854703020062001007070005804000002916500000003621900000409100070200500430010308692'],
    [42, '860043001430100200200600308009010630070020050048060700604002005002001063900480027'],
    [2026, '052004093107008600083009070905000040004927100070000309060800930009500408340700250'],
    [
      123456789,
      '500096403096000081000800062000502804038010290204309000870003000620000350403950007',
    ],
    [
      4294967295,
      '800200030320849700900501820009100070200050009050007400098305007002798043030002008',
    ],
  ],
  orta: [
    [1, '804003020062001007070005804000002016500000003620900000409100070200500430010300602'],
    [42, '060040001430100200200600308009000630070020050048000700604002005002001063900080020'],
    [2026, '052004093107008600000009070900000040004927100070000009060800000009500408340700250'],
    [
      123456789,
      '500006403090000081000800062000502800038010290004309000870003000620000050403900007',
    ],
    [
      4294967295,
      '800200030320049700000501020009100070200050009050007400090305000002790043030002008',
    ],
  ],
  zor: [
    [1, '000000900017098000903600701306007000070129060000500407401005309000480210005000000'],
    [42, '060080004059007002100300090000001200007423600001900000010004003900200140500010020'],
    [2026, '000002080080601900100000074000360708060000030308054000740000009003506020020100000'],
    [
      123456789,
      '042007000080025300000010500067000040108000607050000290005040000009760050000200910',
    ],
    [
      4294967295,
      '006500740200008900001000003060010300150000084002060070600000500005900006017003200',
    ],
  ],
  uzman: [
    [1, '000480003001000092008090000084300500100548006005009740000030400790000200400062000'],
    [42, '000800700000003460057200000100620008800305001500081007000006320031700000006008000'],
    [2026, '000300050008007000200845060000030504102000906409060000080459001000700400010003000'],
    [
      123456789,
      '000800200000050073000030901070400805085060130903005040504010000890020000006009000',
    ],
    [
      4294967295,
      '103060000000002000005070203300400670650030028017006009706020300000600000000090807',
    ],
  ],
};

/** Sürüm 1: günlük bulmaca (tarih → bulmaca). */
const DAILY_V1: [string, string][] = [
  [
    '2026-12-01',
    '107000500004200007090100600018050003752000968600080210009004020800009400006000309',
  ],
  [
    '2026-12-06',
    '800000057002090014090506000400600100000489000005002006000701080670030200510000009',
  ],
  [
    '2027-01-01',
    '000079003007100006010056720050700981000000000981002070068390010100005200500240000',
  ],
];

const asText = (p: number[]) => p.join('');

describe('altın testler: üretici sürüm 1', () => {
  it('sürüm hâlâ 1 (artırıldıysa yeni sürümün altın dizgelerini ekle)', () => {
    expect(GENERATOR_VERSION).toBe(1);
  });

  for (const [difficulty, rows] of Object.entries(V1) as [Difficulty, [number, string][]][]) {
    it.each(rows)(`${difficulty}: tohum %d her zaman aynı bulmacayı verir`, (seed, expected) => {
      const p = seededPuzzle(difficulty, seed, 1);
      expect(asText(p.puzzle)).toBe(expected);
      // Çözüm bulmacayla tutarlı, verilenler korunuyor ve zorluk gerçekten istenen.
      expect(p.puzzle.every((v, i) => v === 0 || v === p.solution[i])).toBe(true);
      expect(grade(p.puzzle).difficulty).toBe(difficulty);
    });
  }

  it.each(DAILY_V1)('günlük bulmaca %s her zaman aynı', (date, expected) => {
    expect(asText(dailyPuzzle(date).puzzle)).toBe(expected);
  });

  it('kod → bulmaca: kodu çözüp üretmek aynı bulmacayı verir', () => {
    const [seed, expected] = V1.zor[1];
    const code = encodeCode({ version: 1, difficulty: 'zor', seed });
    const r = decodeCode(code, GENERATOR_VERSION);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(asText(seededPuzzle(r.data.difficulty, r.data.seed, r.data.version).puzzle)).toBe(
      expected,
    );
  });

  it('haftalık bulmaca 2026-W49 her zaman aynı ve zor', () => {
    const p = weeklyPuzzle('2026-W49');
    expect(asText(p.puzzle)).toBe(
      '602400008080030200430008000307001000050000030000300106000100042003090010800007603',
    );
    expect(grade(p.puzzle).difficulty).toBe('zor');
  });
});

describe('altın testler: kod biçimi', () => {
  it('sabit veriler her zaman aynı koda dönüşür', () => {
    expect(encodeCode({ version: 1, difficulty: 'kolay', seed: 0 })).toBe('400-000-07H');
    expect(encodeCode({ version: 1, difficulty: 'zor', seed: 123456789 })).toBe('60X-DWT-5D5');
    expect(encodeCode({ version: 1, difficulty: 'uzman', seed: 4294967295 })).toBe('7ZZ-ZZZ-ZZ6');
    expect(encodeCode({ version: 7, difficulty: 'orta', seed: 42 })).toBe('X00-000-AJZ');
  });
});
