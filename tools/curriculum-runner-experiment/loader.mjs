import { registerHooks, createRequire } from 'node:module';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const facadePrefix = 'fcc-rust-facade:';
const identifier = /^[A-Za-z_$][\w$]*$/;
export function installLoader({ repo, bridge, originalHarness }) {
  const repoRequire = createRequire(path.join(repo, 'curriculum/package.json'));
  const ts = repoRequire('typescript-5.9.2');
  const shim = new URL('./vitest-shim.mjs', import.meta.url).href;
  const fileHandler = path.join(repo, 'curriculum/src/file-handler.ts');
  const handler = path.join(
    repo,
    'packages/challenge-builder/dist/typescript-worker-handler.js'
  );
  const sources = new Map();
  const mocks = new Map();
  function facade(key, source) {
    const url = facadePrefix + key;
    sources.set(url, source);
    return { url, format: 'module', shortCircuit: true };
  }
  function fileCandidate(specifier, parentURL) {
    if (!(
      specifier.startsWith('.') ||
      specifier.startsWith('/') ||
      specifier.startsWith('file:')
    ))
      return;
    const url = new URL(specifier, parentURL);
    if (url.protocol !== 'file:') return;
    const original = fileURLToPath(url);
    const candidates = [original];
    if (original.endsWith('.js'))
      candidates.push(original.slice(0, -3) + '.ts');
    if (!path.extname(original))
      candidates.push(
        ...['.js', '.ts', '.mjs', '/index.js', '/index.ts'].map(
          ext => original + ext
        )
      );
    for (const candidate of candidates) {
      if (existsSync(candidate) && statSync(candidate).isFile()) {
        const result = pathToFileURL(candidate);
        result.search = url.search;
        return result.href;
      }
    }
  }
  function mockFacade(url, target, kind) {
    if (kind === 'typescript') {
      mocks.set('typescript', url);
      return facade(
        'typescript',
        `const b=globalThis[Symbol.for('fcc.rust-adapter')];
        export const setupTSCompiler=(...args)=>b.invokeMock('typescript','setupTSCompiler',args);
        export const compileTypeScriptCode=(...args)=>b.invokeMock('typescript','compileTypeScriptCode',args);`
      );
    }
    const source = readFileSync(target, 'utf8');
    const names = [
      ...source.matchAll(
        /^export\s+(?:async\s+)?(?:function|const|class)\s+(\w+)/gm
      )
    ].map(x => x[1]);
    if (!names.length)
      throw new Error(`Unable to enumerate automock exports: ${target}`);
    const original = url + (url.includes('?') ? '&' : '?') + 'fccOriginal=1';
    mocks.set('file-handler', url);
    return facade(
      'file-handler',
      `import * as actual from ${JSON.stringify(original)};
      const mock=globalThis[Symbol.for('fcc.rust-adapter')].automock(actual);
      ${names.map(name => `export const ${name}=mock[${JSON.stringify(name)}];`).join('\n')}`
    );
  }
  bridge.mockOriginal = async kind => {
    const url = mocks.get(kind);
    if (!url) throw new Error(`Mock original not resolved: ${kind}`);
    return import(url + (url.includes('?') ? '&' : '?') + 'fccOriginal=1');
  };
  return registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === 'vitest') return { url: shim, shortCircuit: true };
      if (sources.has(specifier)) return { url: specifier, shortCircuit: true };
      const candidate = fileCandidate(specifier, context.parentURL);
      const isRequire = context.conditions.includes('require');
      let result = nextResolve(
        candidate && isRequire
          ? fileURLToPath(candidate)
          : (candidate ?? specifier),
        context
      );
      if (!result.url.startsWith('file:')) return result;
      const url = new URL(result.url);
      const target = fileURLToPath(url);
      if (!isRequire && !url.searchParams.has('fccOriginal')) {
        if (target === handler)
          return mockFacade(result.url, target, 'typescript');
        if (bridge.mockFileHandler && target === fileHandler)
          return mockFacade(result.url, target, 'file-handler');
      }
      // Vite's CJS interop permits lodash named imports; Node's static export
      // analysis does not enumerate lodash's generated method assignments.
      if (
        !isRequire &&
        /\/node_modules\/lodash\/(lodash|fp)\.js$/.test(target)
      ) {
        const req = createRequire(result.url);
        const actual = req(target);
        const names = Object.keys(actual).filter(
          name => identifier.test(name) && name !== 'default'
        );
        return facade(
          'cjs:' + encodeURIComponent(target),
          `import {createRequire} from 'node:module';
          const value=createRequire(${JSON.stringify(result.url)})(${JSON.stringify(target)});
          export default value;
          ${names.map(name => `export const ${name}=value[${JSON.stringify(name)}];`).join('\n')}`
        );
      }
      if (!isRequire && target.endsWith('.json'))
        return facade(
          'json:' + encodeURIComponent(target),
          `export default ${readFileSync(target, 'utf8')};`
        );
      return result;
    },
    load(url, context, nextLoad) {
      if (sources.has(url))
        return {
          format: 'module',
          source: sources.get(url),
          shortCircuit: true
        };
      if (!url.startsWith('file:')) return nextLoad(url, context);
      const filename = fileURLToPath(url);
      const owned =
        filename.startsWith(repo + '/') && !filename.includes('/node_modules/');
      if (!owned || !/\.(?:[cm]?js|ts)$/.test(filename))
        return nextLoad(url, context);
      let source =
        filename === path.join(repo, 'curriculum/src/test/test-challenges.js')
          ? originalHarness
          : readFileSync(filename, 'utf8');
      if (filename.endsWith('.ts'))
        source = ts.transpileModule(source, {
          fileName: filename,
          compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.ESNext,
            verbatimModuleSyntax: false,
            esModuleInterop: true
          }
        }).outputText;
      const moduleSource =
        /^(?:import\s|export\s)/m.test(source) || filename.endsWith('.mjs');
      if (!moduleSource)
        return { format: 'commonjs', source, shortCircuit: true };
      // Vite supplies these CommonJS-compatible path globals to local sources.
      if (
        /\b__dirname\b/.test(source) &&
        !/(?:const|let|var)\s+__dirname\b/.test(source)
      )
        source =
          `const __dirname=${JSON.stringify(path.dirname(filename))};\n` +
          source;
      if (
        /\b__filename\b/.test(source) &&
        !/(?:const|let|var)\s+__filename\b/.test(source)
      )
        source = `const __filename=${JSON.stringify(filename)};\n` + source;
      return { format: 'module', source, shortCircuit: true };
    }
  });
}
