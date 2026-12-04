import AsyncStorage from '@react-native-async-storage/async-storage';

import { KEYS } from '../../src/storage/persist';
import { applyRound, parseProgress, starsOf, useAcademyStore } from '../../src/store/academyStore';

describe('akademi ilerlemesi', () => {
  it('en iyi yıldız korunur, tur sayısı artar', () => {
    let p = applyRound({}, 'xWing', 2);
    expect(p.xWing).toEqual({ stars: 2, rounds: 1 });
    p = applyRound(p, 'xWing', 1);
    expect(p.xWing).toEqual({ stars: 2, rounds: 2 });
    p = applyRound(p, 'xWing', 3);
    expect(p.xWing).toEqual({ stars: 3, rounds: 3 });
    expect(starsOf(p)).toEqual({ xWing: 3 });
  });

  it('bozuk kayıt temizlenir', () => {
    expect(parseProgress(null)).toEqual({});
    expect(
      parseProgress({
        xWing: { stars: 9, rounds: 2 },
        swordfish: { stars: 'x', rounds: 1 },
        hiddenPair: { stars: 2, rounds: 0 },
        bilinmeyen: { stars: 3, rounds: 3 },
      }),
    ).toEqual({ xWing: { stars: 3, rounds: 2 }, swordfish: { stars: 1, rounds: 1 } });
  });

  it('kalıcı: kaydedilir ve yüklenir', async () => {
    useAcademyStore.getState().recordRound('nakedSingle', 3);
    await new Promise((r) => setTimeout(r, 0));
    const raw = JSON.parse((await AsyncStorage.getItem(KEYS.academy))!);
    expect(raw.nakedSingle).toEqual({ stars: 3, rounds: 1 });
    useAcademyStore.setState({ progress: {}, hydrated: false });
    await useAcademyStore.getState().load();
    expect(useAcademyStore.getState().progress.nakedSingle).toEqual({ stars: 3, rounds: 1 });
    expect(useAcademyStore.getState().hydrated).toBe(true);
  });
});
