import { describe, it, expect, vi } from 'vitest';

import { setupServer, superRequest } from '../../../vitest.utils.js';
import {
  AUTH0_CLIENT_ID,
  AUTH0_DOMAIN,
  HOME_LOCATION
} from '../../utils/env.js';

vi.hoisted(() => vi.stubEnv('FCC_ENABLE_DEV_LOGIN_MODE', 'false'));

describe('GET /signout with Auth0', () => {
  setupServer();

  it('should respond with the Auth0 logout URL', async () => {
    const res = await superRequest('/signout', { method: 'GET' });

    expect(res.status).toBe(200);
    // SAFETY: the route's 200 schema serializes logoutUrl as a string.
    const body = res.body as { logoutUrl: string };
    const logoutUrl = new URL(body.logoutUrl);
    expect(logoutUrl.host).toBe(AUTH0_DOMAIN);
    expect(logoutUrl.pathname).toBe('/v2/logout');
    expect(logoutUrl.searchParams.get('client_id')).toBe(AUTH0_CLIENT_ID);
    expect(logoutUrl.searchParams.get('returnTo')).toBe(
      `${HOME_LOCATION}/learn`
    );
  });
});
