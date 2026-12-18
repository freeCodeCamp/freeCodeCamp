import type { FastifyPluginCallback } from 'fastify';

import { signout } from '../../schemas.js';
import {
  AUTH0_CLIENT_ID,
  AUTH0_DOMAIN,
  FCC_ENABLE_DEV_LOGIN_MODE,
  HOME_LOCATION
} from '../../utils/env.js';

function auth0LogoutUrl(): string {
  const url = new URL(`https://${AUTH0_DOMAIN}/v2/logout`);
  url.searchParams.set('client_id', AUTH0_CLIENT_ID);
  url.searchParams.set('returnTo', `${HOME_LOCATION}/learn`);

  return url.href;
}

/**
 * Route handler for signing out.
 *
 * @param fastify The Fastify instance.
 * @param _options Options passed to the plugin via `fastify.register(plugin,
 * options)`.
 * @param done Callback to signal that the logic has completed.
 */
export const signoutRoute: FastifyPluginCallback = (
  fastify,
  _options,
  done
) => {
  fastify.get(
    '/signout',
    {
      schema: signout
    },
    async (req, reply) => {
      void reply.clearOurCookies();
      fastify.Sentry?.metrics?.count('auth.signed_out', 1);
      req.log.info({ audit: true }, 'User signed out');

      await reply.send(
        FCC_ENABLE_DEV_LOGIN_MODE ? {} : { logoutUrl: auth0LogoutUrl() }
      );
    }
  );
  done();
};
