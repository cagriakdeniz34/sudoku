import { formatTime } from '../../src/utils/format';

describe('formatTime', () => {
  it('dakika:saniye biçimi', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65_400)).toBe('1:05');
    expect(formatTime(-5)).toBe('0:00');
  });
  it('bir saati geçince saat de gösterilir', () => {
    expect(formatTime(3_726_000)).toBe('1:02:06');
  });
});
