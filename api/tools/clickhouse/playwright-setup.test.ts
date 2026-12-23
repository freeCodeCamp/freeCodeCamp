import { execFileSync } from 'node:child_process';

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { setupClickHouse } from '../../../e2e/clickhouse-setup.js';

vi.mock('node:child_process', () => ({ execFileSync: vi.fn() }));

describe('Playwright ClickHouse setup', () => {
  const fetch = vi.fn<typeof globalThis.fetch>();

  beforeEach(() => {
    vi.stubEnv('CLICKHOUSE_URL', 'http://localhost:8123');
    vi.stubEnv('CLICKHOUSE_USERNAME', 'default');
    vi.stubEnv('CLICKHOUSE_DATABASE', 'freecodecamp');
    vi.stubEnv('CI', '');
    vi.stubGlobal('fetch', fetch);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fetch.mockResolvedValue(new Response('Ok.'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test('does nothing when ClickHouse is not configured', async () => {
    vi.stubEnv('CLICKHOUSE_URL', '');

    await setupClickHouse();

    expect(fetch).not.toHaveBeenCalled();
    expect(execFileSync).not.toHaveBeenCalled();
  });

  test('probes a configured local server before running migrations', async () => {
    vi.stubEnv('CLICKHOUSE_URL', 'http://localhost:8123/clickhouse/');

    await setupClickHouse();

    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch.mock.calls[0]?.[0]).toEqual(
      new URL('http://localhost:8123/clickhouse/ping')
    );
    expect(fetch.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
    expect(execFileSync).toHaveBeenCalledWith(
      'pnpm',
      ['--dir', expect.any(String), 'clickhouse:migrate'],
      { stdio: 'inherit' }
    );
    expect(console.warn).not.toHaveBeenCalled();
  });

  test.each([
    new TypeError('fetch failed'),
    new DOMException('The operation timed out', 'TimeoutError')
  ])('warns and skips local migrations when unreachable: %s', async error => {
    fetch.mockRejectedValue(error);

    await expect(setupClickHouse()).resolves.toBeUndefined();

    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('Skipping local Playwright migrations')
    );
    expect(execFileSync).not.toHaveBeenCalled();
  });

  test('does not suppress migration failures in CI', async () => {
    vi.stubEnv('CI', 'true');
    const error = new Error('ClickHouse connection refused');
    vi.mocked(execFileSync).mockImplementation(() => {
      throw error;
    });

    await expect(setupClickHouse()).rejects.toBe(error);

    expect(fetch).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  test('does not suppress local migration failures after a successful probe', async () => {
    const error = new Error('Applied migration was changed or removed');
    vi.mocked(execFileSync).mockImplementation(() => {
      throw error;
    });

    await expect(setupClickHouse()).rejects.toBe(error);

    expect(console.warn).not.toHaveBeenCalled();
  });

  test.each(['CLICKHOUSE_USERNAME', 'CLICKHOUSE_DATABASE'])(
    'lets the migrator reject missing %s without skipping',
    async setting => {
      vi.stubEnv(setting, '');
      const error = new Error(`${setting} is required`);
      vi.mocked(execFileSync).mockImplementation(() => {
        throw error;
      });

      await expect(setupClickHouse()).rejects.toBe(error);

      expect(fetch).not.toHaveBeenCalled();
      expect(console.warn).not.toHaveBeenCalled();
    }
  );

  test('does not treat an HTTP error as an unreachable local server', async () => {
    fetch.mockResolvedValue(new Response('', { status: 401 }));

    await expect(setupClickHouse()).rejects.toThrow('HTTP 401');

    expect(execFileSync).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  test.each(['not a URL', 'ftp://localhost:8123'])(
    'rejects an invalid local URL: %s',
    async url => {
      vi.stubEnv('CLICKHOUSE_URL', url);

      await expect(setupClickHouse()).rejects.toThrow();

      expect(fetch).not.toHaveBeenCalled();
      expect(execFileSync).not.toHaveBeenCalled();
      expect(console.warn).not.toHaveBeenCalled();
    }
  );
});
