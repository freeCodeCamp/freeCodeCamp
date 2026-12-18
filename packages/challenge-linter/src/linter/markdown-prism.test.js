import {
  mkdtempSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import Prism from 'prismjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { configure } from '../index.js';

const goodMarkdown = readFileSync(
  new URL('../fixtures/good.md', import.meta.url),
  'utf8'
);
const configPath = fileURLToPath(
  new URL('../fixtures/rules.yaml', import.meta.url)
);

describe('Prism code block languages', () => {
  let lint;
  let temporaryDirectory;
  const files = [];

  beforeAll(() => {
    ({ lint } = configure(configPath));
    temporaryDirectory = mkdtempSync(
      fileURLToPath(new URL('../../.prism-native-', import.meta.url))
    );
  });

  afterAll(() => {
    files.forEach(file => unlinkSync(file));
    if (temporaryDirectory) rmdirSync(temporaryDirectory);
  });

  const writeMarkdown = markdown => {
    const file = path.join(temporaryDirectory, `document-${files.length}.md`);
    writeFileSync(file, markdown, 'utf8');
    files.push(file);
    return file;
  };

  it.each(['plain', 'plaintext', 'text', 'txt'])(
    'accepts %s as a Prism core plain-text grammar',
    async language => {
      expect(
        Prism.highlight('a < b && c', Prism.languages[language], language)
      ).toBe('a &lt; b &amp;&amp; c');

      const file = writeMarkdown(
        goodMarkdown.replace('```yml', `\`\`\`${language}`)
      );
      const result = await lint([file]);
      expect(result[file]).toEqual([]);
    }
  );

  it.each(['python', 'py'])(
    'retains support for the %s component language',
    async language => {
      const file = writeMarkdown(
        `# Component language\n\n\`\`\`${language}\nprint('hello')\n\`\`\`\n`
      );
      const result = await lint([file]);
      expect(result[file]).toEqual([]);
    }
  );

  it.each(['extend', 'DFS', 'insertBefore'])(
    'rejects the %s namespace helper as a language',
    async language => {
      expect(typeof Prism.languages[language]).toBe('function');
      const file = writeMarkdown(
        goodMarkdown.replace('```yml', `\`\`\`${language}`)
      );
      const result = await lint([file]);
      expect(result[file]).toEqual([
        expect.objectContaining({
          ruleNames: ['prism-langs'],
          errorDetail: `'${language.toLowerCase()}' is not recognised.`
        })
      ]);
    }
  );

  it('continues to reject an unknown language', async () => {
    const file = writeMarkdown(
      goodMarkdown.replace('```yml', '```not-a-prism-language')
    );
    const result = await lint([file]);
    expect(result[file]).toEqual([
      expect.objectContaining({
        ruleNames: ['prism-langs'],
        errorDetail: "'not-a-prism-language' is not recognised."
      })
    ]);
  });

  it('accepts plain text and a component in the same document', async () => {
    const file = writeMarkdown(
      goodMarkdown.replace('```yml', '```text') +
        "\n```python\nprint('hello')\n```\n"
    );
    const result = await lint([file]);
    expect(result[file]).toEqual([]);
  });
});
