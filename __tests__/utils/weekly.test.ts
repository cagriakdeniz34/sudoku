import { seedFromString } from '../../src/engine';
import {
  WEEKLY_DIFFICULTY,
  daysLeftInWeek,
  isWeekKey,
  isoWeekKey,
  weekDeadlineText,
  weeklySeed,
} from '../../src/utils/weekly';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

describe('haftalık turnuva (Faz 9.6)', () => {
  it('ISO hafta: pazartesi başlar, yılın ilk perşembesini içeren hafta 1', () => {
    expect(isoWeekKey(day(2026, 12, 4))).toBe('2026-W49'); // cuma
    expect(isoWeekKey(day(2026, 11, 30))).toBe('2026-W49'); // pazartesi
    expect(isoWeekKey(day(2026, 12, 6))).toBe('2026-W49'); // pazar
    expect(isoWeekKey(day(2026, 12, 7))).toBe('2026-W50');
    expect(isoWeekKey(day(2025, 12, 29))).toBe('2026-W01'); // yıl taşması (geri)
    expect(isoWeekKey(day(2027, 1, 1))).toBe('2026-W53'); // 53 haftalık yıl
    expect(isoWeekKey(day(2021, 1, 3))).toBe('2020-W53');
    expect(isoWeekKey(new Date(2026, 2, 29, 3, 30))).toBe('2026-W13'); // yaz saati geçişi
  });

  it('hafta anahtarı doğrulama', () => {
    expect(isWeekKey('2026-W49')).toBe(true);
    expect(isWeekKey('2026-W53')).toBe(true);
    expect(isWeekKey('2025-W53')).toBe(false);
    expect(isWeekKey('2026-W00')).toBe(false);
    expect(isWeekKey('2026-W7')).toBe(false);
    expect(isWeekKey(49)).toBe(false);
  });

  it('tohum ve zorluk belgedeki gibi', () => {
    expect(weeklySeed('2026-W49')).toBe(seedFromString('hafta-2026-W49'));
    expect(WEEKLY_DIFFICULTY).toBe('zor');
  });

  it('kalan süre: pazar 23:59’a kadar', () => {
    expect(daysLeftInWeek(day(2026, 11, 30))).toBe(6);
    expect(daysLeftInWeek(day(2026, 12, 6))).toBe(0);
    expect(weekDeadlineText(day(2026, 12, 4))).toBe('Pazar 23:59’a kadar · 2 gün');
    expect(weekDeadlineText(day(2026, 12, 6))).toBe('Bugün 23:59’a kadar');
  });
});
