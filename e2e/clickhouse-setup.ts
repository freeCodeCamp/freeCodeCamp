import { execFileSync } from 'node:child_process';
import path from 'node:path';

/** Applies migrations once without sharing authentication state between tests. */
export async function setupClickHouse(): Promise<void> {
  const url = process.env.CLICKHOUSE_URL;
  if (!url) return;

  // Let the migrator reject incomplete configuration, even when offline.
  if (
    !process.env.CI &&
    process.env.CLICKHOUSE_USERNAME &&
    process.env.CLICKHOUSE_DATABASE
  ) {
    const pingUrl = new URL(url);
    if (pingUrl.protocol !== 'http:' && pingUrl.protocol !== 'https:') {
      throw new Error('CLICKHOUSE_URL must use HTTP or HTTPS.');
    }
    // This is only a liveness check; the migrator still validates credentials
    // and schema changes. Preserve any HTTP proxy path configured in the URL.
    pingUrl.pathname = `${pingUrl.pathname.replace(/\/$/, '')}/ping`;
    pingUrl.username = '';
    pingUrl.password = '';
    pingUrl.search = '';
    pingUrl.hash = '';

    let response: Response;
    try {
      response = await fetch(pingUrl, {
        signal: AbortSignal.timeout(2000)
      });
    } catch {
      console.warn(
        'ClickHouse is unreachable. Skipping local Playwright migrations; start ClickHouse to test activity storage.'
      );
      return;
    }
    await response.body?.cancel();
    if (!response.ok) {
      throw new Error(
        `ClickHouse liveness check failed with HTTP ${response.status}.`
      );
    }
  }

  execFileSync(
    'pnpm',
    ['--dir', path.resolve(__dirname, '..'), 'clickhouse:migrate'],
    { stdio: 'inherit' }
  );
}

export default setupClickHouse;
