import { type Page } from '@playwright/test';
import { test, expect } from './fixtures/isolated-user';

import translations from '../client/i18n/locales/english/translations.json';
import { focusEditor, getEditors } from './utils/editor';

const testPage =
  '/learn/responsive-web-design-v9/workshop-debug-coding-journey-blog-page/step-1';

const getCaret = (page: Page) =>
  getEditors(page).evaluate((el: HTMLTextAreaElement) => ({
    index: el.selectionStart,
    char: el.value[el.selectionStart]
  }));

const moveThroughClosingTag = async (page: Page) => {
  await page.keyboard.press('Control+g');
  await page.keyboard.type('20:22');
  await page.keyboard.press('Enter');

  let previous = await getCaret(page);
  expect(previous.char).toBe('g');

  for (const char of ['e', 's', '<', '/', 'h', '4', '>']) {
    await page.keyboard.press('ArrowRight');
    const current = await getCaret(page);

    expect(current.char).toBe(char);
    expect(current.index).toBeGreaterThan(previous.index);
    previous = current;
  }
};

test.describe('Editor screen reader content', () => {
  test.skip(({ isMobile }) => isMobile);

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
  });

  test('should keep the caret moving past 500 characters', async ({ page }) => {
    // The caret gets stuck at 500 in auto mode. Remove once #70025 is fixed.
    test.fail();
    await moveThroughClosingTag(page);
  });

  test('should keep the caret moving past 500 characters in accessibility mode', async ({
    page
  }) => {
    await page.keyboard.press('Control+e');
    await moveThroughClosingTag(page);
  });
});
