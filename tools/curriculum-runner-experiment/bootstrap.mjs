import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline';

const args = Object.fromEntries(
  Array.from({ length: (process.argv.length - 2) / 2 }, (_, i) => [
    process.argv[2 + i * 2],
    process.argv[3 + i * 2]
  ])
);
const repo = path.resolve(args['--repo']);
const scratch = path.resolve(
  args['--scratch'] ??
    path.join(import.meta.dirname, 'runtime-assets', String(process.pid))
);
const req = createRequire(path.join(repo, 'curriculum/package.json'));
const stdout = process.stdout.write.bind(process.stdout);
process.stdout.write = (...params) => process.stderr.write(...params);
const send = value => stdout(JSON.stringify(value) + '\n');
const [puppeteer, sirv, polka] = await Promise.all(
  ['puppeteer', 'sirv', 'polka'].map(
    async name => (await import(pathToFileURL(req.resolve(name)).href)).default
  )
);
const helperPackage = path.join(
  repo,
  'node_modules/.pnpm/@freecodecamp+curriculum-helpers@9.0.1/node_modules/@freecodecamp/curriculum-helpers'
);
const version = JSON.parse(
  readFileSync(path.join(helperPackage, 'package.json'), 'utf8')
).version;
const baseline = path.join(helperPackage, 'dist/test-runner');
const baselineHash = createHash('sha256')
  .update(readFileSync(path.join(baseline, 'index.js')))
  .digest('hex');
if (
  baselineHash !==
  'f92e6f0463f7cd4d9cb3784acc98f473b7d605ce43a6d1537c4607d5fb99b375'
)
  throw new Error(`Unexpected baseline helper hash ${baselineHash}`);
mkdirSync(scratch, { recursive: true });
cpSync(
  path.join(repo, 'tools/client-plugins/browser-scripts/dist/js'),
  path.join(scratch, 'js'),
  { recursive: true }
);
// The shared build can be under A/B mutation. Always overwrite the entire helper
// directory with the immutable installed version before serving anything.
cpSync(baseline, path.join(scratch, 'js/test-runner', version), {
  recursive: true
});
writeFileSync(
  path.join(scratch, 'index.html'),
  readFileSync(path.join(repo, 'curriculum/src/test/stubs/index.html'))
);
const app = polka();
app.use('/dist', sirv(path.join(scratch, 'js/test-runner', version)));
app.use('/', sirv(scratch));
let browser;
await new Promise((resolve, reject) => {
  app.listen(8080, '127.0.0.1', resolve);
  app.server.once('error', reject);
});
const executablePath =
  process.env.PUPPETEER_EXECUTABLE_PATH ??
  path.resolve(
    repo,
    '../browser-cache/chrome-headless-shell/linux-157.0.8103.78/chrome-headless-shell-linux64/chrome-headless-shell'
  );
try {
  browser = await puppeteer.launch({
    executablePath,
    headless: 'shell',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage'
    ]
  });
  send({
    ok: true,
    ready: true,
    endpoint: browser.wsEndpoint(),
    helperVersion: version,
    helperHash: baselineHash,
    assets: scratch,
    browserVersion: await browser.version()
  });
  for await (const line of createInterface({
    input: process.stdin,
    crlfDelay: Infinity
  })) {
    const message = JSON.parse(line);
    if (message.op !== 'shutdown') {
      send({ ok: false, error: { message: 'Expected shutdown' } });
      continue;
    }
    break;
  }
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => app.server.close(resolve));
}
send({ ok: true, shutdown: true });
process.exit(0);
