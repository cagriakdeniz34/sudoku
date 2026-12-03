import {
  PEERS,
  UNITS,
  nextPlacement,
  type HintChain,
  type Step,
  type Technique,
} from '../../src/engine';
import { blockerSentence, describeHint, unitPlace } from '../../src/utils/hintText';
import { EXAMPLES } from '../helpers/examples';
import { parse } from '../helpers/sudoku';

const ALL_TECHNIQUES = Object.keys(EXAMPLES) as Technique[];

/** Bir örneği baştan sona ipucuyla çözerken her zinciri döndürür. */
function chains(technique: Technique): { values: number[]; chain: HintChain }[] {
  const values = parse(EXAMPLES[technique]);
  const out: { values: number[]; chain: HintChain }[] = [];
  while (values.includes(0)) {
    const chain = nextPlacement(values)!;
    out.push({ values: values.slice(), chain });
    const { cell, digit } = chain.placement.placements[0];
    values[cell] = digit;
  }
  return out;
}

/** Engelleyen bilgisinin tahtayla tutarlı olduğunu doğrular. */
function checkBlockers(values: number[], step: Step) {
  const { cell: target, digit: d } = step.placements[0];
  const blockers = step.blockers!;
  expect(blockers).toBeDefined();
  for (const b of blockers) {
    expect(values[b.cell]).toBe(b.digit);
    expect(UNITS[b.unit]).toContain(b.cell);
    for (const c of b.covers) expect(UNITS[b.unit]).toContain(c);
  }
  if (step.technique === 'hiddenSingle') {
    const excluded = step.excluded!;
    const unit = UNITS[step.units[0]];
    expect(excluded).not.toContain(target);
    for (const e of excluded) {
      expect(unit).toContain(e);
      expect(values[e]).toBe(0);
    }
    expect(excluded.length).toBe(unit.filter((i) => i !== target && values[i] === 0).length);
    for (const b of blockers) {
      expect(b.digit).toBe(d);
      for (const c of b.covers) expect(excluded).toContain(c);
    }
    // Her engelleyen en az bir hücreyi ilk kez örter (açgözlü, gereksiz engelleyen yok).
    const seen = new Set<number>();
    for (const b of blockers) {
      expect(b.covers.some((c) => !seen.has(c))).toBe(true);
      b.covers.forEach((c) => seen.add(c));
    }
  } else {
    // Tek aday: her engelleyen hedefin komşusu, farklı rakamlar, hedef rakam yok.
    const digits = blockers.map((b) => b.digit);
    expect(new Set(digits).size).toBe(digits.length);
    expect(digits).not.toContain(d);
    for (const b of blockers) {
      expect(PEERS[target]).toContain(b.cell);
      expect(b.covers).toEqual([target]);
    }
  }
}

describe('ipucu "neden" bilgisi (grader)', () => {
  it.each(ALL_TECHNIQUES)('%s: yerleştirme adımının engelleyenleri tutarlı', (technique) => {
    for (const { values, chain } of chains(technique)) checkBlockers(values, chain.placement);
  });

  it('elemesiz gizli tekte her dışlanan hücre dolu bir engelleyenle örtülür', () => {
    let checked = 0;
    for (const t of ALL_TECHNIQUES) {
      for (const { chain } of chains(t)) {
        const p = chain.placement;
        if (p.technique !== 'hiddenSingle' || chain.eliminations.length) continue;
        const covered = new Set(p.blockers!.flatMap((b) => b.covers));
        expect([...covered].sort()).toEqual([...p.excluded!].sort());
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('elemesiz tek adayda diğer sekiz rakamın hepsi bir engelleyenle açıklanır', () => {
    let checked = 0;
    for (const t of ALL_TECHNIQUES) {
      for (const { chain } of chains(t)) {
        const p = chain.placement;
        if (p.technique !== 'nakedSingle' || chain.eliminations.length) continue;
        expect(p.blockers!.length).toBe(8);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('her eleme adımı için uygulanmadan önceki adaylar saklanır', () => {
    for (const { chain } of chains('xWing')) {
      expect(chain.before.length).toBe(chain.eliminations.length);
      chain.eliminations.forEach((s, k) => {
        for (const { cell, digit } of s.eliminations) {
          expect(chain.before[k][cell] & (1 << digit)).not.toBe(0);
        }
      });
    }
  });
});

describe('ipucu görsel katmanı ve engelleyen cümlesi', () => {
  it('birim adları', () => {
    expect(unitPlace(1)).toBe('2. satırda');
    expect(unitPlace(15)).toBe('7. sütunda');
    expect(unitPlace(18)).toBe('sol üst kutuda');
    expect(unitPlace(26)).toBe('sağ alt kutuda');
  });

  it('gizli tek cümlesi engelleyen birimleri adlandırır', () => {
    const step: Step = {
      technique: 'hiddenSingle',
      placements: [{ cell: 0, digit: 6 }],
      eliminations: [],
      highlightCells: [],
      digits: [6],
      units: [18],
      excluded: [1, 9],
      blockers: [
        { cell: 5, digit: 6, unit: 0, covers: [1] },
        { cell: 63, digit: 6, unit: 9, covers: [9] },
      ],
    };
    expect(blockerSentence(step)).toBe(
      'Diğer hücrelere 6 gelemez: 1. satırda ve 1. sütunda zaten 6 var.',
    );
    expect(blockerSentence({ ...step, blockers: step.blockers!.slice(0, 1) })).toBe(
      'Diğer hücrelere 6 gelemez: 1. satırda zaten 6 var. ' +
        'Kalan hücrelerden 6 notlarla veya önceki elemelerle silindi.',
    );
    expect(blockerSentence({ ...step, excluded: [], blockers: [] })).toBe(
      'Bu kutudaki tek boş hücre burası.',
    );
  });

  it('tek aday cümlesi rakamları birim birim sayar', () => {
    const step: Step = {
      technique: 'nakedSingle',
      placements: [{ cell: 0, digit: 9 }],
      eliminations: [],
      highlightCells: [],
      digits: [9],
      units: [],
      blockers: [
        { cell: 1, digit: 2, unit: 0, covers: [0] },
        { cell: 2, digit: 1, unit: 0, covers: [0] },
        { cell: 9, digit: 3, unit: 9, covers: [0] },
      ],
    };
    expect(blockerSentence(step)).toBe(
      'Başka rakam gelemez: 1. satırda 1 ve 2; 1. sütunda 3 zaten var. ' +
        '4, 5, 6, 7 ve 8 ise notlarla veya önceki elemelerle silindi.',
    );
  });

  it.each(ALL_TECHNIQUES)('%s: HintInfo katmanı tutarlı', (technique) => {
    for (const { values, chain } of chains(technique)) {
      const info = describeHint(chain);
      expect(info.text).toContain(blockerSentence(chain.placement));
      expect(info.blockers).not.toContain(info.cell);
      for (const b of info.blockers) expect(values[b]).not.toBe(0);
      for (const c of info.crossed) expect(values[c]).toBe(0);
      expect(info.crossed).not.toContain(info.cell);
      if (chain.eliminations.length === 0) expect(info.marks).toEqual([]);
      for (const m of info.marks) {
        expect(values[m.cell]).toBe(0);
        expect(m.keep & ~m.mask).toBe(0);
        expect(m.strike & ~m.mask).toBe(0);
      }
    }
  });

  it('aday eleyen teknikte silinecekler üstü çizili, desen adayları vurgulu işaretlenir', () => {
    for (const t of ['nakedPair', 'pointing', 'xWing'] as Technique[]) {
      const hit = chains(t).find(({ chain }) => chain.eliminations.some((s) => s.technique === t))!;
      expect(hit).toBeDefined();
      const info = describeHint(hit.chain);
      const key = hit.chain.eliminations.find((s) => s.technique === t)!;
      // Anlatılan adım en zor adım: bu örneklerde aranan teknik.
      expect(info.cells).toEqual(key.highlightCells);
      for (const { cell, digit } of key.eliminations) {
        const m = info.marks.find((x) => x.cell === cell)!;
        expect(m.strike & (1 << digit)).not.toBe(0);
      }
      const keepCells = info.marks.filter((m) => m.keep);
      expect(keepCells.length).toBeGreaterThanOrEqual(2);
      for (const m of keepCells) expect(key.highlightCells).toContain(m.cell);
    }
  });
});
