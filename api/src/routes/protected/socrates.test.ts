/* oxlint-disable typescript/no-unsafe-member-access */
import {
  describe,
  test,
  expect,
  beforeAll,
  beforeEach,
  afterEach,
  vi
} from 'vitest';
import {
  devLogin,
  setupServer,
  createSuperRequest,
  defaultUserId
} from '../../../vitest.utils.js';

const mockedFetch = vi.fn();
vi.stubGlobal('fetch', mockedFetch);

const validPayload = {
  description: 'Make the text say hello',
  userInput: 'Hello world',
  seed: '<h1>Hello</h1>',
  hints: [{ text: 'Check your spelling', failed: true }]
};

describe('socratesRoutes', () => {
  setupServer();

  describe('Authenticated user', () => {
    let superPut: ReturnType<typeof createSuperRequest>;

    beforeAll(async () => {
      const setCookies = await devLogin();
      superPut = createSuperRequest({ method: 'PUT', setCookies });
    });

    afterEach(() => {
      vi.clearAllMocks();
      vi.restoreAllMocks();
    });

    describe('PUT /socrates/get-hint', () => {
      test('should return 403 when user has socrates explicitly disabled', async () => {
        await fastifyTestInstance.prisma.user.update({
          where: { id: defaultUserId },
          data: { socrates: false }
        });

        const response =
          await superPut('/socrates/get-hint').send(validPayload);

        expect(response.status).toBe(403);
        expect(response.body).toStrictEqual({
          error: 'socrates-no-access',
          type: 'danger',
          attempts: 0,
          limit: 0
        });
        expect(mockedFetch).not.toHaveBeenCalled();
      });

      test('should allow access when socrates is null (default)', async () => {
        await fastifyTestInstance.prisma.user.update({
          where: { id: defaultUserId },
          data: { socrates: null }
        });

        mockedFetch.mockResolvedValueOnce({
          ok: true,
          status: 200,
          text: () =>
            Promise.resolve(
              JSON.stringify({ hint: 'Try adding a closing tag.' })
            )
        });

        const response =
          await superPut('/socrates/get-hint').send(validPayload);

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('hint');
      });

      describe('with socrates enabled', () => {
        beforeEach(async () => {
          await fastifyTestInstance.prisma.user.update({
            where: { id: defaultUserId },
            data: { socrates: true }
          });
          await fastifyTestInstance.prisma.socratesUsage.deleteMany({
            where: { userId: defaultUserId }
          });
        });

        test('should return hint on successful Socrates API response', async () => {
          const { Sentry } = fastifyTestInstance;
          const count = vi.fn();
          const distribution = vi.fn();
          vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
            ...Sentry,
            metrics: { ...Sentry.metrics, count, distribution }
          });

          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () =>
              Promise.resolve(
                JSON.stringify({ hint: 'Try adding a closing tag.' })
              )
          });

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(200);
          expect(response.body).toStrictEqual({
            hint: 'Try adding a closing tag.',
            attempts: 1,
            limit: 10
          });
          expect(count).toHaveBeenCalledWith('socrates.hint_granted', 1, {
            attributes: { donorStatus: 'non-donor' }
          });
          expect(distribution).toHaveBeenCalledWith(
            'socrates.upstream_latency_ms',
            expect.any(Number),
            { unit: 'millisecond', attributes: { result: 'success' } }
          );
        });

        test('should send its own request ID to Socrates', async () => {
          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () =>
              Promise.resolve(
                JSON.stringify({ hint: 'Try adding a closing tag.' })
              )
          });

          const response = await superPut('/socrates/get-hint')
            .set('cf-ray', 'edge-ray-123')
            .set('x-request-id', 'client-spoofed')
            .send(validPayload);

          expect(response.status).toBe(200);
          expect(mockedFetch).toHaveBeenCalledOnce();
          expect(mockedFetch.mock.lastCall?.[1]).toHaveProperty(
            ['headers', 'x-request-id'],
            'edge-ray-123'
          );
        });

        test('should not consume an attempt when Socrates serves a fallback hint', async () => {
          const { Sentry } = fastifyTestInstance;
          const count = vi.fn();
          const distribution = vi.fn();
          vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
            ...Sentry,
            metrics: { ...Sentry.metrics, count, distribution }
          });

          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () =>
              Promise.resolve(
                JSON.stringify({
                  hint: 'The hint service is temporarily unavailable.',
                  model_used: 'fallback'
                })
              )
          });

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(500);
          expect(response.body).toStrictEqual({
            error: 'socrates-unavailable',
            type: 'danger',
            attempts: 0,
            limit: 10
          });
          expect(count).toHaveBeenCalledWith(
            'socrates.upstream_call_failed',
            1,
            {
              attributes: { reason: 'fallback' }
            }
          );
          expect(count).not.toHaveBeenCalledWith(
            'socrates.hint_granted',
            1,
            expect.anything()
          );
          expect(distribution).toHaveBeenCalledWith(
            'socrates.upstream_latency_ms',
            expect.any(Number),
            { unit: 'millisecond', attributes: { result: 'failure' } }
          );
          expect(distribution).not.toHaveBeenCalledWith(
            'socrates.upstream_latency_ms',
            expect.any(Number),
            { unit: 'millisecond', attributes: { result: 'success' } }
          );
        });

        test('should give the upstream call a 90 second deadline', async () => {
          const timeout = vi.spyOn(AbortSignal, 'timeout');
          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });

          await superPut('/socrates/get-hint').send(validPayload);

          expect(timeout).toHaveBeenCalledWith(90_000);
          const fetchCall = mockedFetch.mock.calls[0]!;
          expect(fetchCall[1].signal).toBe(timeout.mock.results[0]!.value);
        });

        test('should label upstream latency as a failure on a bad status', async () => {
          const { Sentry } = fastifyTestInstance;
          const distribution = vi.fn();
          vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
            ...Sentry,
            captureException: vi.fn(),
            metrics: { ...Sentry.metrics, count: vi.fn(), distribution }
          });

          mockedFetch.mockResolvedValueOnce({
            ok: false,
            status: 503,
            text: () => Promise.resolve('Service Unavailable')
          });

          await superPut('/socrates/get-hint').send(validPayload);

          expect(distribution).toHaveBeenCalledWith(
            'socrates.upstream_latency_ms',
            expect.any(Number),
            { unit: 'millisecond', attributes: { result: 'failure' } }
          );
        });

        test('should pass session userId, not client-supplied userId', async () => {
          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });

          await superPut('/socrates/get-hint').send({
            ...validPayload
          });

          const fetchCall = mockedFetch.mock.calls[0]!;
          const body = JSON.parse(fetchCall[1].body as string) as {
            userId: string;
          };
          expect(body.userId).toBe(defaultUserId);
        });

        test('should use session userId even when userId is sent in body', async () => {
          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });

          await superPut('/socrates/get-hint').send({
            ...validPayload,
            userId: 'attacker-id'
          });

          const fetchCall = mockedFetch.mock.calls[0]!;
          const body = JSON.parse(fetchCall[1].body as string) as {
            userId: string;
          };
          expect(body.userId).toBe(defaultUserId);
          expect(body.userId).not.toBe('attacker-id');
        });

        test('should drop unknown keys before the upstream call (locks removeAdditional: all)', async () => {
          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });

          await superPut('/socrates/get-hint').send({
            ...validPayload,
            challengeType: 'rust',
            hints: [{ text: 'Check your spelling', failed: true, id: 7 }]
          });

          const fetchCall = mockedFetch.mock.calls[0]!;
          const body = JSON.parse(fetchCall[1].body as string) as Record<
            string,
            unknown
          >;
          expect(Object.keys(body).sort()).toStrictEqual([
            'description',
            'hints',
            'seed',
            'userId',
            'userInput'
          ]);
          expect(body.hints).toStrictEqual([
            { text: 'Check your spelling', failed: true }
          ]);
        });

        test('should return 429 when Socrates API rate limits', async () => {
          const { Sentry } = fastifyTestInstance;
          const count = vi.fn();
          vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
            ...Sentry,
            metrics: { ...Sentry.metrics, count }
          });

          mockedFetch.mockResolvedValueOnce({
            ok: false,
            status: 429,
            text: () => Promise.resolve('')
          });

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(429);
          expect(response.body).toStrictEqual({
            error: 'socrates-rate-limit',
            type: 'info',
            attempts: 0,
            limit: 10
          });
          expect(count).toHaveBeenCalledWith('socrates.rate_limit_hit', 1, {
            attributes: { source: 'upstream', donorStatus: 'non-donor' }
          });
        });

        test.each([
          [
            'a Socrates JSON body',
            JSON.stringify({
              message: 'Prompt too long: 43531 characters (max 32000)',
              status: 400
            })
          ],
          ['an empty body', ''],
          ['an HTML body', '<!DOCTYPE html><html><body>Blocked</body></html>']
        ])(
          'should send the generic client error on 400 with %s',
          async (_label, upstreamBody) => {
            const { Sentry } = fastifyTestInstance;
            const count = vi.fn();
            vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
              ...Sentry,
              metrics: { ...Sentry.metrics, count }
            });

            mockedFetch.mockResolvedValueOnce({
              ok: false,
              status: 400,
              text: () => Promise.resolve(upstreamBody)
            });

            const response =
              await superPut('/socrates/get-hint').send(validPayload);

            expect(response.status).toBe(400);
            expect(response.body).toStrictEqual({
              error: 'socrates-unable-to-generate',
              type: 'info',
              attempts: 0,
              limit: 10
            });
            expect(count).toHaveBeenCalledWith(
              'socrates.upstream_call_failed',
              1,
              { attributes: { reason: 'bad_status' } }
            );
          }
        );

        test('should return 500 and capture on other Socrates API errors', async () => {
          const { Sentry } = fastifyTestInstance;
          const captureException = vi.fn();
          const count = vi.fn();
          vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
            ...Sentry,
            captureException,
            metrics: { ...Sentry.metrics, count }
          });

          mockedFetch.mockResolvedValueOnce({
            ok: false,
            status: 503,
            text: () => Promise.resolve('Service Unavailable')
          });

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(500);
          expect(response.body).toStrictEqual({
            error: 'socrates-unavailable',
            type: 'danger',
            attempts: 0,
            limit: 10
          });
          expect(captureException).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
              message: 'Socrates API returned an error status'
            }),
            { tags: { socrates_upstream_status: '503' } }
          );
          expect(count).toHaveBeenCalledWith(
            'socrates.upstream_call_failed',
            1,
            { attributes: { reason: 'bad_status' } }
          );
        });

        test('should return 500 and capture when Socrates API returns invalid JSON', async () => {
          const { Sentry } = fastifyTestInstance;
          const captureException = vi.fn();
          const count = vi.fn();
          vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
            ...Sentry,
            captureException,
            metrics: { ...Sentry.metrics, count }
          });

          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () => Promise.resolve('not json')
          });

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(500);
          expect(response.body.type).toBe('danger');
          expect(response.body.attempts).toBe(0);
          expect(response.body.limit).toBe(10);
          expect(captureException).toHaveBeenCalledExactlyOnceWith(
            expect.any(Error)
          );
          expect(count).toHaveBeenCalledWith(
            'socrates.upstream_call_failed',
            1,
            { attributes: { reason: 'invalid_response' } }
          );
        });

        test('should return 500 and capture when Socrates API returns no hint', async () => {
          const { Sentry } = fastifyTestInstance;
          const captureException = vi.fn();
          const count = vi.fn();
          vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
            ...Sentry,
            captureException,
            metrics: { ...Sentry.metrics, count }
          });

          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ foo: 'bar' }))
          });

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(500);
          expect(response.body.type).toBe('danger');
          expect(response.body.attempts).toBe(0);
          expect(response.body.limit).toBe(10);
          expect(captureException).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
              message: 'Socrates API did not return a hint'
            })
          );
          expect(count).toHaveBeenCalledWith(
            'socrates.upstream_call_failed',
            1,
            { attributes: { reason: 'missing_hint' } }
          );
        });

        test('should return 500 when fetch throws', async () => {
          mockedFetch.mockRejectedValueOnce(new Error('Network error'));

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(500);
          expect(response.body).toStrictEqual({
            error: 'socrates-unavailable',
            type: 'danger',
            attempts: 0,
            limit: 10
          });
        });

        test('should not capture a fetch network failure', async () => {
          const { Sentry } = fastifyTestInstance;
          const captureException = vi.fn();
          const count = vi.fn();
          const distribution = vi.fn();
          vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
            ...Sentry,
            captureException,
            metrics: { ...Sentry.metrics, count, distribution }
          });

          const networkError = Object.assign(new TypeError('fetch failed'), {
            cause: Object.assign(new Error('connect ECONNREFUSED'), {
              code: 'ECONNREFUSED'
            })
          });
          mockedFetch.mockRejectedValueOnce(networkError);

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(500);
          expect(captureException).not.toHaveBeenCalled();
          expect(count).toHaveBeenCalledWith(
            'socrates.upstream_call_failed',
            1,
            { attributes: { reason: 'network' } }
          );
          expect(distribution).toHaveBeenCalledWith(
            'socrates.upstream_latency_ms',
            expect.any(Number),
            { unit: 'millisecond', attributes: { result: 'failure' } }
          );
        });

        test('should capture a genuine TypeError bug from the handler', async () => {
          const { Sentry } = fastifyTestInstance;
          const captureException = vi.fn();
          const count = vi.fn();
          vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
            ...Sentry,
            captureException,
            metrics: { ...Sentry.metrics, count }
          });

          const bugError = new TypeError(
            "Cannot read properties of undefined (reading 'foo')"
          );
          mockedFetch.mockRejectedValueOnce(bugError);

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(500);
          expect(captureException).toHaveBeenCalledExactlyOnceWith(bugError);
          expect(count).toHaveBeenCalledWith(
            'socrates.upstream_call_failed',
            1,
            { attributes: { reason: 'exception' } }
          );
        });

        test('should not capture an upstream timeout', async () => {
          const { Sentry } = fastifyTestInstance;
          const captureException = vi.fn();
          const count = vi.fn();
          vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
            ...Sentry,
            captureException,
            metrics: { ...Sentry.metrics, count }
          });

          const timeoutError = new DOMException(
            'The operation was aborted due to timeout',
            'TimeoutError'
          );
          mockedFetch.mockRejectedValueOnce(timeoutError);

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(500);
          expect(response.body).toStrictEqual({
            error: 'socrates-unavailable',
            type: 'danger',
            attempts: 0,
            limit: 10
          });
          expect(captureException).not.toHaveBeenCalled();
          expect(count).toHaveBeenCalledWith(
            'socrates.upstream_call_failed',
            1,
            { attributes: { reason: 'timeout' } }
          );
        });
      });

      describe('daily usage entitlements', () => {
        beforeEach(async () => {
          await fastifyTestInstance.prisma.user.update({
            where: { id: defaultUserId },
            data: { socrates: true, isDonating: false }
          });
          await fastifyTestInstance.prisma.socratesUsage.deleteMany({
            where: { userId: defaultUserId }
          });
        });

        afterEach(() => {
          vi.clearAllMocks();
        });

        test('should return attempts=1 and limit=10 on first hint for non-donor', async () => {
          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(200);
          expect(response.body.attempts).toBe(1);
          expect(response.body.limit).toBe(10);
        });

        test('should increment attempts on each request', async () => {
          mockedFetch.mockResolvedValue({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });

          await superPut('/socrates/get-hint').send(validPayload);
          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(200);
          expect(response.body.attempts).toBe(2);
        });

        test('should return 429 when non-donor exceeds 10 hints/day', async () => {
          const { Sentry } = fastifyTestInstance;
          const count = vi.fn();
          vi.spyOn(fastifyTestInstance, 'Sentry', 'get').mockReturnValue({
            ...Sentry,
            metrics: { ...Sentry.metrics, count }
          });

          mockedFetch.mockResolvedValue({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });

          for (let i = 0; i < 10; i++) {
            await superPut('/socrates/get-hint').send(validPayload);
          }

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(429);
          expect(response.body.attempts).toBe(10);
          expect(response.body.limit).toBe(10);
          expect(response.body.error).toBe('socrates-daily-limit');
          expect(mockedFetch).toHaveBeenCalledTimes(10);
          expect(count).toHaveBeenCalledWith('socrates.rate_limit_hit', 1, {
            attributes: { source: 'local', donorStatus: 'non-donor' }
          });
        });

        test('should not inflate count beyond limit on repeated 429s', async () => {
          mockedFetch.mockResolvedValue({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });

          // Exhaust the non-donor limit
          for (let i = 0; i < 10; i++) {
            await superPut('/socrates/get-hint').send(validPayload);
          }

          // Make extra requests that should all be 429
          for (let i = 0; i < 5; i++) {
            const res = await superPut('/socrates/get-hint').send(validPayload);
            expect(res.status).toBe(429);
          }

          // Upgrade to donor (limit: 20) and verify access is restored
          await fastifyTestInstance.prisma.user.update({
            where: { id: defaultUserId },
            data: { isDonating: true }
          });

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(200);
          expect(response.body.attempts).toBe(11);
          expect(response.body.limit).toBe(20);
        });

        test('should enforce the non-donor limit for concurrent requests', async () => {
          mockedFetch.mockResolvedValue({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });

          const results = await Promise.allSettled(
            Array.from({ length: 20 }, () =>
              superPut('/socrates/get-hint').send(validPayload)
            )
          );
          const rejected = results.filter(
            result => result.status === 'rejected'
          );
          expect(rejected).toEqual([]);
          const responses = results
            .filter(result => result.status === 'fulfilled')
            .map(result => result.value);

          expect(responses.filter(({ status }) => status === 200)).toHaveLength(
            10
          );
          expect(responses.filter(({ status }) => status === 429)).toHaveLength(
            10
          );
          expect(mockedFetch).toHaveBeenCalledTimes(10);

          const now = new Date();
          const usage =
            await fastifyTestInstance.prisma.socratesUsage.findUniqueOrThrow({
              where: {
                userId_date: {
                  userId: defaultUserId,
                  date: new Date(
                    Date.UTC(
                      now.getUTCFullYear(),
                      now.getUTCMonth(),
                      now.getUTCDate()
                    )
                  )
                }
              }
            });
          expect(usage.count).toBe(10);
        });

        test('should allow 20 hints/day for donors', async () => {
          await fastifyTestInstance.prisma.user.update({
            where: { id: defaultUserId },
            data: { isDonating: true }
          });

          mockedFetch.mockResolvedValue({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });

          let response =
            await superPut('/socrates/get-hint').send(validPayload);
          expect(response.status).toBe(200);

          for (let i = 1; i < 20; i++) {
            response = await superPut('/socrates/get-hint').send(validPayload);
            expect(response.status).toBe(200);
          }

          expect(response.body.attempts).toBe(20);
          expect(response.body.limit).toBe(20);

          response = await superPut('/socrates/get-hint').send(validPayload);
          expect(response.status).toBe(429);
        });

        test('should not consume an attempt on upstream API error', async () => {
          mockedFetch.mockResolvedValueOnce({
            ok: false,
            status: 500,
            text: () => Promise.resolve('Server Error')
          });

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(500);
          expect(response.body.attempts).toBe(0);
          expect(response.body.limit).toBe(10);
        });

        test('should not count yesterday usage against today limit', async () => {
          const yesterday = new Date();
          yesterday.setUTCDate(yesterday.getUTCDate() - 1);
          const yesterdayUTC = new Date(
            Date.UTC(
              yesterday.getUTCFullYear(),
              yesterday.getUTCMonth(),
              yesterday.getUTCDate()
            )
          );

          await fastifyTestInstance.prisma.socratesUsage.create({
            data: { userId: defaultUserId, date: yesterdayUTC, count: 3 }
          });

          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });

          const response =
            await superPut('/socrates/get-hint').send(validPayload);

          expect(response.status).toBe(200);
          expect(response.body.attempts).toBe(1);
        });
      });

      describe('validation', () => {
        beforeEach(async () => {
          await fastifyTestInstance.prisma.user.update({
            where: { id: defaultUserId },
            data: { socrates: true, isDonating: false }
          });
          await fastifyTestInstance.prisma.socratesUsage.deleteMany({
            where: { userId: defaultUserId }
          });
        });

        test('should return 400 when userInput is empty string', async () => {
          const response = await superPut('/socrates/get-hint').send({
            ...validPayload,
            userInput: ''
          });

          expect(response.status).toBe(400);
          expect(response.body).toStrictEqual({
            error: 'socrates-invalid-request',
            type: 'info',
            attempts: 0,
            limit: 0
          });
          expect(mockedFetch).not.toHaveBeenCalled();
        });

        test('should accept request without userInput', async () => {
          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () =>
              Promise.resolve(
                JSON.stringify({ hint: 'Try adding a closing tag.' })
              )
          });

          const { userInput: _unused, ...payloadWithoutUserInput } =
            validPayload;
          const response = await superPut('/socrates/get-hint').send(
            payloadWithoutUserInput
          );

          expect(response.status).toBe(200);
          expect(response.body).toHaveProperty('hint');
          expect(mockedFetch).toHaveBeenCalledTimes(1);
        });

        test('should return 400 when seed is empty', async () => {
          const response = await superPut('/socrates/get-hint').send({
            ...validPayload,
            seed: ''
          });

          expect(response.status).toBe(400);
          expect(mockedFetch).not.toHaveBeenCalled();
        });

        test('should return 400 when userInput and seed are both blank', async () => {
          const response = await superPut('/socrates/get-hint').send({
            ...validPayload,
            userInput: ' ',
            seed: '\n'
          });

          expect(response.status).toBe(400);
          expect(response.body).toStrictEqual({
            error: 'socrates-invalid-request',
            type: 'info',
            attempts: 0,
            limit: 10
          });
          expect(mockedFetch).not.toHaveBeenCalled();
        });

        test('should report real usage counters when input is blank', async () => {
          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () => Promise.resolve(JSON.stringify({ hint: 'A hint.' }))
          });
          await superPut('/socrates/get-hint').send(validPayload);

          const response = await superPut('/socrates/get-hint').send({
            ...validPayload,
            userInput: ' ',
            seed: ' '
          });

          expect(response.status).toBe(400);
          expect(response.body).toStrictEqual({
            error: 'socrates-invalid-request',
            type: 'info',
            attempts: 1,
            limit: 10
          });
        });

        test('should return 400 when seed is blank and userInput is absent', async () => {
          const { userInput: _unused, ...rest } = validPayload;
          const response = await superPut('/socrates/get-hint').send({
            ...rest,
            seed: ' '
          });

          expect(response.status).toBe(400);
          expect(mockedFetch).not.toHaveBeenCalled();
        });

        test('should accept a blank seed when userInput has content', async () => {
          mockedFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: () =>
              Promise.resolve(
                JSON.stringify({ hint: 'Try adding a closing tag.' })
              )
          });

          const response = await superPut('/socrates/get-hint').send({
            ...validPayload,
            seed: ' '
          });

          expect(response.status).toBe(200);
          expect(mockedFetch).toHaveBeenCalledTimes(1);
        });

        test('should return 400 when description is empty', async () => {
          const response = await superPut('/socrates/get-hint').send({
            ...validPayload,
            description: ''
          });

          expect(response.status).toBe(400);
          expect(mockedFetch).not.toHaveBeenCalled();
        });

        test('should return 400 when required fields are missing', async () => {
          const response = await superPut('/socrates/get-hint').send({});

          expect(response.status).toBe(400);
          expect(mockedFetch).not.toHaveBeenCalled();
        });
      });
    });
  });

  describe('Unauthenticated user', () => {
    test('should not return a hint for unauthenticated requests', async () => {
      const response = await createSuperRequest({ method: 'PUT' })(
        '/socrates/get-hint'
      ).send(validPayload);

      // Unauthenticated requests fail before reaching the route handler
      expect(response.status).not.toBe(200);
      expect(response.body).not.toHaveProperty('hint');
    });
  });
});
