import { readFileSync } from 'node:fs';

import { lint as markdownlint } from 'markdownlint/promise';
import { describe, expect, it } from 'vitest';

import * as lintYAML from './markdown-yaml.js';

const badYML = readFileSync(
  new URL('../fixtures/badYML.md', import.meta.url),
  'utf8'
);
const goodYML = readFileSync(
  new URL('../fixtures/good.md', import.meta.url),
  'utf8'
);

describe('YAML code block languages', () => {
  it.each([
    ['canonical yml', badYML, 1],
    ['canonical yaml', badYML.replace('```yml', '```yaml'), 1],
    ['valid yml', goodYML, 0],
    ['uppercase YML', badYML.replace('```yml', '```YML'), 1],
    ['trailing space', badYML.replace('```yml', '```yml '), 1],
    ['leading space', badYML.replace('```yml', '``` yml'), 1],
    ['padded uppercase YAML', badYML.replace('```yml', '``` YAML '), 1],
    ['valid uppercase YML', goodYML.replace('```yml', '```YML'), 0],
    ['JavaScript exclusion', badYML.replace('```yml', '```js'), 0]
  ])('%s', async (_name, markdown, errorCount) => {
    const results = await markdownlint({
      strings: { fixture: markdown },
      customRules: [lintYAML],
      config: { default: false, 'yaml-linter': true },
      markdownItFactory: () =>
        import('markdown-it').then(module => module.default({ html: true }))
    });

    expect(results.fixture).toHaveLength(errorCount);
  });
});
