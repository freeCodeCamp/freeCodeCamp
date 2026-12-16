import type { FastifyPluginCallback, FastifyRequest } from 'fastify';
import validator from 'validator';

import { AUTH0_DOMAIN } from '../../utils/env.js';
import { auth0Client } from '../../plugins/auth0.js';
import { createAccessToken } from '../../utils/tokens.js';
import { findOrCreateUser } from '../helpers/auth-helpers.js';
import { clientNetInfo } from '../../utils/logger.js';

const getUserinfoFromAuth0 = async (
  req: FastifyRequest
): Promise<{ email: string; emailVerified: unknown } | null> => {
  const auth0Res = await fetch(`https://${AUTH0_DOMAIN}/userinfo`, {
    headers: {
      Authorization: req.headers.authorization ?? ''
    }
  });

  if (!auth0Res.ok) {
    req.log.warn({ status: auth0Res.status }, 'Auth0 userinfo request failed');
    if (auth0Res.status >= 500) {
      req.server.Sentry?.captureException(
        new Error('Auth0 userinfo request failed'),
        { extra: { status: auth0Res.status } }
      );
    }
    return null;
  }

  // For now, we assume the response is a JSON object. If not, we can't proceed
  // and the only safe thing to do is to throw.
  const { email, email_verified } = (await auth0Res.json()) as {
    email?: string;
    email_verified?: unknown;
  };
  return typeof email === 'string'
    ? { email, emailVerified: email_verified }
    : null;
};

/**
 * Route handler for Mobile authentication.
 *
 * @param fastify The Fastify instance.
 * @param _options Options passed to the plugin via `fastify.register(plugin, options)`.
 * @param done Callback to signal that the logic has completed.
 *
 */
export const mobileAuth0Routes: FastifyPluginCallback = (
  fastify,
  _options,
  done
) => {
  // TODO(Post-MVP): move this into the app, so that we add this hook once for
  // all auth routes.
  fastify.addHook('onRequest', fastify.redirectIfSignedIn);

  fastify.get('/mobile-login', async (req, reply) => {
    const userinfo = await getUserinfoFromAuth0(req);

    req.log.debug('Mobile app login attempt');

    if (!userinfo) {
      req.log.error(
        clientNetInfo(req),
        'Could not get email from Auth0 to log in'
      );

      fastify.Sentry?.metrics?.count('auth.mobile_login_attempted', 1, {
        attributes: { result: 'failure', reason: 'no_email' }
      });

      return reply.status(401).send({
        message: 'We could not log you in, please try again in a moment.',
        type: 'danger'
      });
    }
    const { email, emailVerified } = userinfo;
    // security: sign in only with an email the provider marks verified.
    if (emailVerified !== true) {
      req.log.warn(clientNetInfo(req), 'Email is not verified for login');

      fastify.Sentry?.metrics?.count('auth.mobile_login_attempted', 1, {
        attributes: { result: 'failure', reason: 'email_not_verified' }
      });

      return reply.status(401).send({
        message:
          'Please verify your email with your sign-in provider, or sign in with an email link.',
        type: 'danger'
      });
    }
    if (!validator.default.isEmail(email)) {
      req.log.warn(
        clientNetInfo(req),
        'Email is incorrectly formatted for login'
      );

      fastify.Sentry?.metrics?.count('auth.mobile_login_attempted', 1, {
        attributes: { result: 'failure', reason: 'invalid_format' }
      });

      return reply.status(400).send({
        message: 'The email is incorrectly formatted',
        type: 'danger'
      });
    }

    const { id } = await findOrCreateUser(fastify, email);

    fastify.Sentry?.metrics?.count('auth.mobile_login_attempted', 1, {
      attributes: { result: 'success' }
    });

    reply.setAccessTokenCookie(createAccessToken(id));
  });

  done();
};

/**
 * Route handler for authentication routes.
 *
 * @param fastify The Fastify instance.
 * @param _options Options passed to the plugin via `fastify.register(plugin, options)`.
 * @param done Callback to signal that the logic has completed.
 */
export const authRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  // All routes are registered by the auth0 plugin, but we need an extra plugin
  // (this one) to encapsulate the auth0 decorators. Otherwise auth0OAuth will
  // be available globally.
  void fastify.register(auth0Client);
  done();
};
