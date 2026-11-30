// Metadata-only verification of the pinned Vitest discovery/size-sort rule.
// Run after generation, outside the suite timer; never imports or runs tests.
import assert from 'node:assert/strict';
import { readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const [repo, output] = process.argv.slice(2);
assert(path.isAbsolute(repo) && path.isAbsolute(output));
const curriculum = path.join(repo, 'curriculum');
const vitestPackage = realpathSync(
  path.join(curriculum, 'node_modules/vitest/package.json')
);
const req = createRequire(vitestPackage);
const vitestVersion = JSON.parse(readFileSync(vitestPackage, 'utf8')).version;
const tinyglobbyVersion = req('tinyglobby/package.json').version;
assert.equal(vitestVersion, '4.1.12');
assert.equal(tinyglobbyVersion, '0.2.17');
const { glob } = req('tinyglobby');
const projects = [
  {
    name: '@freecodecamp/curriculum',
    cwd: curriculum,
    include: ['**/*.{test,spec}.?(c|m)[jt]s?(x)'],
    ignore: ['src/test/blocks-generated/**/*.test.js', 'dist', 'node_modules'],
    count: 10
  },
  {
    name: 'test',
    cwd: path.join(curriculum, 'src/test'),
    include: ['blocks-generated/**/*.test.js'],
    ignore: ['**/node_modules/**', '**/.git/**'],
    count: 1129
  }
];
const entries = [];
for (const project of projects) {
  const files = await glob(project.include, {
    cwd: project.cwd,
    ignore: project.ignore,
    dot: true,
    expandDirectories: false
  });
  assert.equal(files.length, project.count);
  const rows = files.map(file => ({
    file: path.relative(curriculum, path.join(project.cwd, file)),
    sizeBytes: statSync(path.join(project.cwd, file)).size,
    project: project.name
  }));
  const stable = [...rows].sort((a, b) => b.sizeBytes - a.sizeBytes);
  const lexicalTies = [...rows].sort(
    (a, b) =>
      b.sizeBytes - a.sizeBytes ||
      (a.file < b.file ? -1 : a.file > b.file ? 1 : 0)
  );
  assert.deepEqual(
    stable,
    lexicalTies,
    'Current hosted Vitest discovery ties differ from the Rust rule'
  );
  entries.push(...stable);
}
writeFileSync(
  output,
  JSON.stringify(
    {
      vitestVersion,
      tinyglobbyVersion,
      matchesStableVitestSizeSort: true,
      reference: 'Vitest 4.1.12 globAllTestFiles + uncached BaseSequencer.sort',
      limitation:
        'Verifies current checkout/platform discovery ties; runtime slot assignment can still differ.',
      entries: entries.map((entry, queueIndex) => ({ ...entry, queueIndex }))
    },
    null,
    2
  ) + '\n'
);
