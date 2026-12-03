import { Alert } from 'react-native';

import {
  HAPTICS_SUPPORTED,
  IS_WEB,
  WEB_MAX_WIDTH,
  confirmAction,
  frameWidth,
} from '../../src/utils/platform';

describe('platform (mobil)', () => {
  it('mobilde web değil, titreşim destekli, genişlik sınırsız', () => {
    expect(IS_WEB).toBe(false);
    expect(HAPTICS_SUPPORTED).toBe(true);
    expect(frameWidth(WEB_MAX_WIDTH + 400)).toBe(WEB_MAX_WIDTH + 400);
  });

  it('confirmAction mobilde Alert ile sorar; onay düğmesi geri çağrıyı çalıştırır', () => {
    const spy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const onConfirm = jest.fn();
    confirmAction({
      title: 'Başlık',
      message: 'Mesaj',
      confirmText: 'Sıfırla',
      destructive: true,
      onConfirm,
    });
    const [title, message, buttons] = spy.mock.calls[0];
    expect(title).toBe('Başlık');
    expect(message).toBe('Mesaj');
    expect(buttons?.map((b) => [b.text, b.style])).toEqual([
      ['Vazgeç', 'cancel'],
      ['Sıfırla', 'destructive'],
    ]);
    expect(onConfirm).not.toHaveBeenCalled();
    buttons?.[1].onPress?.();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});

describe('platform (web)', () => {
  const load = () => {
    let mod!: typeof import('../../src/utils/platform');
    jest.isolateModules(() => {
      jest.doMock('react-native', () => ({ Platform: { OS: 'web' }, Alert: { alert: jest.fn() } }));
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- izole modül yüklemesi
      mod = require('../../src/utils/platform');
    });
    jest.dontMock('react-native');
    return mod;
  };

  it("web'de titreşim kapalı, sütun genişliği sınırlı", () => {
    const m = load();
    expect(m.IS_WEB).toBe(true);
    expect(m.HAPTICS_SUPPORTED).toBe(false);
    expect(m.frameWidth(1920)).toBe(m.WEB_MAX_WIDTH);
    expect(m.frameWidth(390)).toBe(390);
  });

  it("web'de onay tarayıcının confirm penceresiyle sorulur", () => {
    const m = load();
    const g = globalThis as { confirm?: (text: string) => boolean };
    const saved = g.confirm;
    const onConfirm = jest.fn();
    g.confirm = jest.fn(() => false);
    m.confirmAction({ title: 'T', message: 'M', confirmText: 'Evet', onConfirm });
    expect(g.confirm).toHaveBeenCalledWith('T\n\nM');
    expect(onConfirm).not.toHaveBeenCalled();
    g.confirm = jest.fn(() => true);
    m.confirmAction({ title: 'T', message: 'M', confirmText: 'Evet', onConfirm });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    g.confirm = saved;
  });
});
