import { EventEmitter } from 'events';
import Innertube from 'youtubei.js';
import type { CookieService } from './cookie.service';
import { YTProvider } from './yt.provider';

describe('YTProvider', () => {
  it('creates one session without the login', async () => {
    const create = jest.spyOn(Innertube, 'create');
    const cookieService = Object.assign(new EventEmitter(), { getCookieString: jest.fn() });
    const provider = new YTProvider(cookieService as unknown as CookieService);

    const first = await provider.initAnonymousYt();
    const second = await provider.initAnonymousYt();

    expect(second).toBe(first);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({ retrieve_player: false });
    expect(cookieService.getCookieString).not.toHaveBeenCalled();
  });

  it('makes a new session after a reset', async () => {
    const cookieService = Object.assign(new EventEmitter(), { getCookieString: jest.fn() });
    const provider = new YTProvider(cookieService as unknown as CookieService);
    const create = jest.spyOn(Innertube, 'create').mockClear();

    await provider.initAnonymousYt();
    provider.resetAnonymousYt();
    await provider.initAnonymousYt();

    expect(create).toHaveBeenCalledTimes(2);
  });
});
