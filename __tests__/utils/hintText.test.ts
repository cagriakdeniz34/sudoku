import { grade, nextPlacement, solve, type Technique } from '../../src/engine';
import { TECHNIQUE_NAMES, describeHint, explainStep } from '../../src/utils/hintText';
import { EXAMPLES } from '../helpers/examples';
import { parse } from '../helpers/sudoku';

const ALL_TECHNIQUES = Object.keys(EXAMPLES) as Technique[];

/** Türkçe, eksiksiz bir cümle mi: boş değil, yer tutucu sızıntısı yok. */
function expectGoodText(text: string) {
  expect(text.length).toBeGreaterThan(20);
  expect(text).not.toMatch(/undefined|NaN|null|\$\{/);
  expect(text.trim().endsWith('.')).toBe(true);
}

describe('ipucu metinleri', () => {
  it('her tekniğin Türkçe adı var', () => {
    for (const t of ALL_TECHNIQUES) expect(TECHNIQUE_NAMES[t].length).toBeGreaterThan(2);
  });

  it.each(ALL_TECHNIQUES)('%s: gerçek bir adım için açıklama metni', (technique) => {
    const step = grade(parse(EXAMPLES[technique])).steps.find((s) => s.technique === technique)!;
    expect(step).toBeDefined();
    const text = explainStep(step);
    expectGoodText(text);
    for (const d of step.digits) expect(text).toContain(String(d));
  });

  it.each(ALL_TECHNIQUES)(
    '%s örneği baştan sona ipucuyla çözülür; her ipucu doğru rakamı ve geçerli metni verir',
    (technique) => {
      const values = parse(EXAMPLES[technique]);
      const solution = solve(values)!;
      const seen = new Set<Technique>();
      while (values.includes(0)) {
        const chain = nextPlacement(values)!;
        expect(chain).not.toBeNull();
        const info = describeHint(chain);
        expect(info.digit).toBe(solution[info.cell]);
        expect(values[info.cell]).toBe(0);
        expectGoodText(info.text);
        expect(info.cells.length).toBeGreaterThan(0);
        for (const s of [...chain.eliminations, chain.placement]) seen.add(s.technique);
        values[info.cell] = info.digit;
      }
      expect(values).toEqual(solution);
      // İpucu zinciri o tekniği gerçekten kullanıyor (en zor teknik olarak anlatılan).
      expect(seen.has(technique)).toBe(true);
    },
  );

  it('eleme zinciri varsa en zor teknik anlatılır ve sonuç cümlesi eklenir', () => {
    const values = parse(EXAMPLES.xWing);
    let found = false;
    while (values.includes(0) && !found) {
      const chain = nextPlacement(values)!;
      const info = describeHint(chain);
      if (chain.eliminations.some((s) => s.technique === 'xWing')) {
        found = true;
        expect(info.title).toBe('X-Wing');
        expect(info.text).toContain(`yalnızca ${info.digit} gelebilir`);
      }
      values[info.cell] = info.digit;
    }
    expect(found).toBe(true);
  });
});
