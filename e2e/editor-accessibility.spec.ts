import { test, expect } from './fixtures/isolated-user';

import { focusEditor } from './utils/editor';

const testPage =
  '/learn/responsive-web-design-v9/workshop-debug-coding-journey-blog-page/step-1';

test.describe('Editor accessibility', () => {
  test('exposes full small challenge files to screen readers by default', async ({
    page,
    isMobile
  }) => {
    test.skip(isMobile, 'This test targets the desktop Monaco editor');

    await page.goto(testPage);
    await page.evaluate(() => localStorage.removeItem('accessibilityMode'));
    await page.reload();
    await focusEditor({ page, isMobile });

    await page.keyboard.press('Control+Home');

    const screenReaderTextArea = page
      .locator('.monaco-editor textarea.inputarea')
      .first();
    await expect(screenReaderTextArea).toBeFocused();

    const readScreenReaderContent = () =>
      screenReaderTextArea.evaluate(
        element => (element as HTMLTextAreaElement).value
      );

    await expect.poll(readScreenReaderContent).toContain('Contact Me');
    await expect.poll(readScreenReaderContent).toContain('camperbot@blog.io');

    const screenReaderContent = await readScreenReaderContent();
    expect(screenReaderContent.length).toBeGreaterThan(500);

    await page.keyboard.press('Control+E');
    await expect.poll(readScreenReaderContent).toBe('');

    await page.keyboard.press('Control+E');
    await expect.poll(readScreenReaderContent).toContain('Contact Me');
  });
});
