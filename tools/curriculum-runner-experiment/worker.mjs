import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { performance } from 'node:perf_hooks';
import { inspect } from 'node:util';
import { createAssertions } from './assertions.mjs';
import { installLoader } from './loader.mjs';

const args = Object.fromEntries(
  Array.from({ length: (process.argv.length - 2) / 2 }, (_, i) => [
    process.argv[2 + i * 2],
    process.argv[3 + i * 2]
  ])
);
const repo = path.resolve(args['--repo']);
const project = args['--project'];
if (!['content', 'tooling'].includes(project))
  throw new Error('Expected --project content|tooling');
process.chdir(path.join(repo, 'curriculum'));
process.env.VITEST_POOL_ID = args['--pool-id'] ?? '1';
const stdout = process.stdout.write.bind(process.stdout);
process.stdout.write = (...params) => process.stderr.write(...params);
const send = value => stdout(JSON.stringify(value) + '\n');
const req = createRequire(path.join(repo, 'curriculum/package.json'));
const vr = createRequire(req.resolve('vitest/package.json'));
const dependency = name => import(pathToFileURL(vr.resolve(name)).href);
const [runnerApi, expectApi, chai, spy, mocker, snapshot, snapshotEnvironment] =
  await Promise.all([
    dependency('@vitest/runner'),
    dependency('@vitest/expect'),
    dependency('chai'),
    dependency('@vitest/spy'),
    dependency('@vitest/mocker'),
    dependency('@vitest/snapshot'),
    dependency('@vitest/snapshot/environment')
  ]);
let activeTest, activeFile, browser, browserContext;
let poisonedError;
const assertions = createAssertions({
  chai,
  api: expectApi,
  SnapshotClient: snapshot.SnapshotClient,
  NodeSnapshotEnvironment: snapshotEnvironment.NodeSnapshotEnvironment,
  current: () => activeTest
});
const mockFactories = new Map();
const mockValues = new Map();
const envStubs = new Map();
const bridge = {
  runnerApi,
  chai,
  expect: assertions.expect,
  mockFileHandler: false,
  collecting: false,
  automock: actual =>
    mocker.mockObject(
      {
        type: 'automock',
        globalConstructors: { Object, Function, Array, RegExp, Map },
        createMockInstance: spy.createMockInstance
      },
      actual
    ),
  async invokeMock(kind, name, params) {
    if (!mockValues.has(kind)) {
      const factory = mockFactories.get(kind);
      if (!factory) throw new Error(`Mock factory not registered: ${kind}`);
      mockValues.set(
        kind,
        Promise.resolve(factory(() => bridge.mockOriginal(kind)))
      );
    }
    const value = await mockValues.get(kind);
    if (typeof value[name] !== 'function')
      throw new Error(`Mock function missing: ${kind}.${name}`);
    return value[name](...params);
  }
};
const vi = {
  fn: spy.fn,
  spyOn: spy.spyOn,
  isMockFunction: spy.isMockFunction,
  clearAllMocks: spy.clearAllMocks,
  resetAllMocks: spy.resetAllMocks,
  restoreAllMocks: spy.restoreAllMocks,
  stubEnv(name, value) {
    if (!envStubs.has(name)) envStubs.set(name, process.env[name]);
    if (value === undefined) delete process.env[name];
    else process.env[name] = String(value);
    return vi;
  },
  unstubAllEnvs() {
    for (const [name, value] of envStubs) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    envStubs.clear();
    return vi;
  },
  mock(specifier, factory) {
    if (
      specifier ===
        '@freecodecamp/challenge-builder/typescript-worker-handler' &&
      typeof factory === 'function'
    ) {
      if (mockFactories.has('typescript'))
        throw new Error('Duplicate TypeScript mock registration');
      mockFactories.set('typescript', factory);
      return;
    }
    if (
      ['./file-handler', './file-handler.js'].includes(specifier) &&
      factory === undefined &&
      bridge.mockFileHandler
    )
      return;
    throw new Error(`Unsupported vi.mock call: ${specifier}`);
  }
};
bridge.vi = new Proxy(vi, {
  get(target, name) {
    if (name in target) return target[name];
    throw new Error(`Unsupported vi API: ${String(name)}`);
  }
});
globalThis[Symbol.for('fcc.rust-adapter')] = bridge;
const originalHarness = execFileSync(
  'git',
  ['show', 'HEAD:curriculum/src/test/test-challenges.js'],
  { cwd: repo, encoding: 'utf8' }
);
const loader = installLoader({ repo, bridge, originalHarness });
const config = {
  root:
    project === 'content'
      ? path.join(repo, 'curriculum/src/test')
      : path.join(repo, 'curriculum'),
  setupFiles: [],
  name: undefined,
  passWithNoTests: false,
  testNamePattern: undefined,
  allowOnly: false,
  sequence: {
    shuffle: false,
    concurrent: false,
    seed: 0,
    hooks: 'stack',
    setupFiles: 'list'
  },
  chaiConfig: undefined,
  maxConcurrency: 5,
  testTimeout: project === 'content' ? 30000 : 5000,
  hookTimeout: project === 'content' ? 60000 : 10000,
  retry: 0,
  includeTaskLocation: false,
  tags: [],
  tagsFilter: undefined,
  strictTags: false
};
const callbacks = new Map();
const tasks = new Map();
let callbackSequence = 0;
let collected = 0;
const runner = {
  config,
  pool: 'forks',
  viteEnvironment: 'ssr',
  trace: (...params) => params.at(-1)(),
  importFile: filepath => import(pathToFileURL(filepath).href),
  extendTaskContext(context) {
    Object.defineProperty(context, 'expect', { get: () => assertions.expect });
    return context;
  }
};
function errorJSON(error) {
  return {
    name: error?.name ?? 'Error',
    message: String(error?.message ?? error),
    stack: error?.stack,
    ...(error?.name === 'AssertionError'
      ? Object.fromEntries(
          ['actual', 'expected', 'operator'].flatMap(key => {
            const descriptor = Object.getOwnPropertyDescriptor(error, key);
            return descriptor && 'value' in descriptor
              ? [
                  [
                    key,
                    inspect(descriptor.value, {
                      depth: 8,
                      maxArrayLength: 100,
                      maxStringLength: 12000,
                      customInspect: false,
                      getters: false
                    })
                  ]
                ]
              : [];
          })
        )
      : {}),
    ...(error instanceof AggregateError
      ? { errors: error.errors.map(errorJSON) }
      : {})
  };
}
function isTimeout(error) {
  return (
    /^(?:Test|Hook) timed out in /.test(error?.message ?? '') ||
    (Array.isArray(error?.errors) && error.errors.some(isTimeout))
  );
}
function register(fn, metadata) {
  const id = `callback-${++callbackSequence}`;
  callbacks.set(id, { fn, ...metadata });
  return id;
}
function cleanupWithDeadline(fn, timeoutMs) {
  return async () => {
    const started = performance.now();
    let timer;
    const timeoutError = () =>
      new Error(
        `Hook timed out in ${timeoutMs}ms. Returned setup cleanup exceeded its original hook deadline.`
      );
    try {
      const value = await Promise.race([
        Promise.resolve().then(fn),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(timeoutError()), timeoutMs);
        })
      ]);
      // A blocking callback can prevent the timer from firing on schedule.
      if (performance.now() - started >= timeoutMs) throw timeoutError();
      return value;
    } finally {
      clearTimeout(timer);
    }
  };
}
function tree(task) {
  tasks.set(task.id, task);
  const output = {
    id: task.id,
    name: task.name,
    type: task.type,
    mode: task.mode,
    timeoutMs: task.timeout ?? config.testTimeout,
    concurrent: task.concurrent ?? false,
    shuffle: task.shuffle ?? false,
    fails: task.fails ?? false,
    retry: task.retry ?? 0,
    repeats: task.repeats ?? 0,
    hooks: {},
    children: []
  };
  if (task.type === 'test') {
    callbacks.set(task.id, { fn: runnerApi.getFn(task), kind: 'test', task });
    return output;
  }
  const hooks = runnerApi.getHooks(task);
  for (const kind of [
    'beforeAll',
    'afterAll',
    'beforeEach',
    'afterEach',
    'aroundAll',
    'aroundEach'
  ]) {
    const registered = hooks?.[kind] ?? [];
    if (kind.startsWith('around') && registered.length)
      throw new Error(`Unsupported ${kind}`);
    output.hooks[kind] = registered.map(fn => ({
      id: register(fn, { kind, suite: task }),
      timeoutMs: fn[Symbol.for('VITEST_CLEANUP_TIMEOUT')] ?? config.hookTimeout
    }));
  }
  output.children = (task.tasks ?? []).map(tree);
  return output;
}
function countTests(task) {
  return task.type === 'test'
    ? 1
    : (task.tasks ?? []).reduce((n, child) => n + countTests(child), 0);
}
async function connectBrowser() {
  if (project !== 'content') return;
  if (!process.env.PUPPETEER_WS_ENDPOINT)
    throw new Error('Missing PUPPETEER_WS_ENDPOINT');
  const puppeteer = (await import(pathToFileURL(req.resolve('puppeteer')).href))
    .default;
  browser = await puppeteer.connect({
    browserWSEndpoint: process.env.PUPPETEER_WS_ENDPOINT
  });
  browserContext = await browser.createBrowserContext();
  globalThis.puppeteerBrowserContext = {
    [process.env.VITEST_POOL_ID]: browserContext
  };
}
async function cleanup() {
  if (browserContext) await browserContext.close();
  if (browser) await browser.disconnect();
  spy.restoreAllMocks();
  vi.unstubAllEnvs();
  loader.deregister();
}
async function handle(message) {
  if (poisonedError && message.op !== 'shutdown')
    return { ok: false, fatal: true, error: errorJSON(poisonedError) };
  switch (message.op) {
    case 'collect': {
      if (activeFile) throw new Error('finishFile must precede next collect');
      if (project === 'tooling' && collected)
        throw new Error('Tooling requires a fresh adapter per file');
      const filepath = path.isAbsolute(message.file)
        ? message.file
        : path.resolve(repo, 'curriculum', message.file);
      bridge.mockFileHandler =
        filepath === path.join(repo, 'curriculum/src/build-curriculum.test.js');
      callbacks.clear();
      tasks.clear();
      const started = performance.now();
      let file;
      bridge.collecting = true;
      try {
        [file] = await runnerApi.collectTests([filepath], runner);
      } finally {
        bridge.collecting = false;
      }
      if (file.result?.state === 'fail')
        throw new AggregateError(
          file.result.errors,
          `Collection failed: ${filepath}`
        );
      activeFile = file;
      collected++;
      await assertions.setup(filepath);
      const serialized = tree(file);
      return {
        ok: true,
        tree: serialized,
        testCount: countTests(file),
        collectDurationMs: performance.now() - started,
        hookSequence: 'stack'
      };
    }
    case 'beginTest': {
      if (activeTest) throw new Error('Previous test has not finished');
      activeTest = tasks.get(message.testId);
      if (activeTest?.type !== 'test')
        throw new Error(`Unknown test ${message.testId}`);
      activeTest.result = { state: 'run' };
      assertions.reset(activeTest);
      return { ok: true };
    }
    case 'call': {
      const callback = callbacks.get(message.id);
      if (!callback) throw new Error(`Unknown callback ${message.id}`);
      const started = performance.now();
      let value;
      try {
        if (callback.kind === 'test' && activeTest !== callback.task)
          throw new Error('Test callback does not match active test');
        if (callback.kind === 'beforeEach' || callback.kind === 'afterEach') {
          if (!activeTest) throw new Error('Per-test hook without active test');
          value = await callback.fn(activeTest.context, callback.suite);
        } else if (
          callback.kind === 'beforeAll' ||
          callback.kind === 'afterAll'
        )
          value = await callback.fn(callback.suite);
        else value = await callback.fn();
        if (activeTest?.result?.pending)
          throw new Error('Dynamic skip is unsupported');
        if (activeTest?.result?.state === 'fail')
          throw new AggregateError(
            activeTest.result.errors ?? [],
            'Test assertions marked the current task failed'
          );
      } catch (error) {
        const fatal = isTimeout(error);
        if (fatal) poisonedError = error;
        return {
          ok: false,
          fatal,
          error: errorJSON(error),
          durationMs: performance.now() - started
        };
      }
      const response = { ok: true, durationMs: performance.now() - started };
      if (typeof value === 'function') {
        if (!['beforeAll', 'beforeEach'].includes(callback.kind))
          throw new Error(`Unexpected cleanup from ${callback.kind}`);
        const timeoutMs =
          callback.fn[Symbol.for('VITEST_CLEANUP_TIMEOUT')] ??
          config.hookTimeout;
        response.cleanupId = register(cleanupWithDeadline(value, timeoutMs), {
          kind: 'cleanup'
        });
      }
      return response;
    }
    case 'endTest': {
      if (!activeTest || activeTest.id !== message.testId)
        throw new Error('endTest mismatch');
      if (message.validateAssertions !== false) assertions.validate();
      return {
        ok: true,
        assertionCalls: assertions.expect.getState().assertionCalls
      };
    }
    case 'finishTest': {
      if (!activeTest || activeTest.id !== message.testId)
        throw new Error('finishTest mismatch');
      const task = activeTest;
      const previouslyFailed = task.result?.state === 'fail';
      const previousErrors = task.result?.errors ?? [];
      task.result = {
        state: message.failed || previouslyFailed ? 'fail' : 'pass',
        errors: previousErrors
      };
      const errors = [];
      if (previouslyFailed && !message.failed)
        errors.push(
          new AggregateError(
            previousErrors,
            'Task was marked failed before completion'
          )
        );
      try {
        // getFn already awaits test-body assertions. Cover assertions added by
        // teardown too, and execute every completion hook as Vitest does.
        for (const result of await Promise.allSettled(task.promises ?? []))
          if (result.status === 'rejected') errors.push(result.reason);
        const onFinished = task.context.onTestFinished;
        const onFailed = task.context.onTestFailed;
        task.context.onTestFinished = task.context.onTestFailed = () => {
          throw new Error(
            'Cannot register test completion hooks inside a completion hook'
          );
        };
        try {
          for (const fn of (task.onFinished ?? []).slice().reverse()) {
            try {
              await fn(task.context);
            } catch (error) {
              errors.push(error);
            }
          }
          if (message.failed || errors.length)
            for (const fn of (task.onFailed ?? []).slice().reverse()) {
              try {
                await fn(task.context);
              } catch (error) {
                errors.push(error);
              }
            }
        } finally {
          task.context.onTestFinished = onFinished;
          task.context.onTestFailed = onFailed;
        }
      } finally {
        task.onFinished = undefined;
        task.onFailed = undefined;
        activeTest = undefined;
      }
      if (errors.length)
        throw new AggregateError(errors, 'Test completion failed');
      return { ok: true };
    }
    case 'finishFile': {
      if (activeTest) throw new Error('Active test at finishFile');
      if (!activeFile) throw new Error('No file to finish');
      const result = await assertions.finish(activeFile.filepath);
      spy.restoreAllMocks();
      activeFile = undefined;
      return { ok: true, snapshot: result };
    }
    case 'shutdown':
      await cleanup();
      await new Promise(resolve => setImmediate(resolve));
      return poisonedError
        ? {
            ok: false,
            fatal: true,
            shutdown: true,
            error: errorJSON(poisonedError)
          }
        : { ok: true, shutdown: true };
    default:
      throw new Error(`Unknown operation ${message.op}`);
  }
}
process.on('unhandledRejection', error => {
  poisonedError = error instanceof Error ? error : new Error(String(error));
  console.error('Unhandled rejection:', poisonedError);
});
await connectBrowser();
send({ ok: true, ready: true, project, poolId: process.env.VITEST_POOL_ID });
for await (const line of createInterface({
  input: process.stdin,
  crlfDelay: Infinity
})) {
  let response;
  try {
    response = await handle(JSON.parse(line));
  } catch (error) {
    const fatal = isTimeout(error);
    if (fatal) poisonedError = error;
    response = { ok: false, fatal, error: errorJSON(error) };
  }
  send(response);
  if (response.shutdown) process.exit(0);
}
await cleanup();
