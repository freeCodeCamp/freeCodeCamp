import { type Page } from '@playwright/test';
import { test, expect } from './fixtures/isolated-user';

import translations from '../client/i18n/locales/english/translations.json';
import { focusEditor, getEditors } from './utils/editor';

const testPage =
  '/learn/responsive-web-design-v9/workshop-debug-coding-journey-blog-page/step-1';

const LIMIT_CHARS = 500;
const target = 'Challenges</h4>';
const startOffset = target.indexOf('g');
const walk = target.slice(startOffset + 1);

const getCaret = (page: Page) =>
  getEditors(page).evaluate((el: HTMLTextAreaElement) => ({
    index: el.selectionStart,
    char: el.value[el.selectionStart]
  }));

const goToLine = async (page: Page, line: number, column: number) => {
  await page.keyboard.press('Control+g');
  await page.keyboard.type(`${line}:${column}`);
  await page.keyboard.press('Enter');
};

const getEditorValue = async (page: Page) => {
  const editor = getEditors(page);
  await goToLine(page, 1, 1);
  await page.keyboard.press('Control+e');
  await expect
    .poll(() => editor.inputValue(), {
      message: `editor content should contain ${target}`
    })
    .toContain(target);
  const value = await editor.inputValue();
  await page.keyboard.press('Control+e');
  return value;
};

const goToOffset = async (page: Page, value: string, offset: number) => {
  const before = value.slice(0, offset).split('\n');
  const line = before.length;
  const column = before[before.length - 1].length + 1;

  await goToLine(page, line, column);
  await expect
    .poll(() => getCaret(page))
    .toEqual({ index: offset, char: value[offset] });
};

const moveThroughClosingTag = async (page: Page, start: number) => {
  for (const [i, char] of walk.split('').entries()) {
    await page.keyboard.press('ArrowRight');
    await expect
      .poll(() => getCaret(page), { timeout: 2000 })
      .toEqual({ index: start + i + 1, char });
  }
};

test.describe('Editor screen reader content', () => {
  test.skip(({ isMobile }) => isMobile);

  let value: string;
  let start: number;

  test.beforeEach(async ({ page, isMobile }) => {
    await page.goto(testPage);

    const previewDialog = page.getByRole('dialog', {
      name: translations.learn['project-preview-title']
    });
    await page
      .getByRole('button', { name: translations.buttons['start-coding'] })
      .click();
    await expect(previewDialog).not.toBeVisible();

    await focusEditor({ page, isMobile });

    value = await getEditorValue(page);
    start = value.indexOf(target) + startOffset;

    expect(start).toBeLessThan(LIMIT_CHARS);
    expect(start + walk.length).toBeGreaterThan(LIMIT_CHARS);
  });

  test('should keep the caret moving past 500 characters', async ({ page }) => {
    await goToOffset(page, value, start);

    // The caret gets stuck at 500 in auto mode. Remove once #70025 is fixed.
    test.fail();
    await moveThroughClosingTag(page, start);
  });

  test('should keep the caret moving past 500 characters in accessibility mode', async ({
    page
  }) => {
    // Monaco only syncs the textarea caret on the next cursor move.
    await page.keyboard.press('Control+e');
    await goToOffset(page, value, start);
    await moveThroughClosingTag(page, start);
  });
});
