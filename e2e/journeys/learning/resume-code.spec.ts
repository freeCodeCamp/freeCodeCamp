import { test, expect } from '../../fixtures/isolated-user';

import translations from '../../../client/i18n/locales/english/translations.json';
import { alertToBeVisible } from '../../utils/alerts';
import { clearEditor, focusEditor } from '../../utils/editor';

test.use({ userPreset: 'new' });

test('a learner resumes saved code and can still run its tests', async ({
  page,
  isMobile,
  browserName
}) => {
  await page.goto(
    '/learn/2022/responsive-web-design/learn-basic-css-by-building-a-cafe-menu/step-14'
  );

  const solution = 'h1, h2, p { text-align: center; }';
  const savedCode = page
    .getByTestId('editor-container-stylescss')
    .getByText(solution, { exact: true });

  await focusEditor({ page, isMobile });
  await clearEditor({ page, browserName, isMobile });
  await page.keyboard.insertText(solution);
  await expect(savedCode).toBeVisible();

  // Checking the code also saves it, so explicitly save before running tests.
  await page.keyboard.press('Control+S');
  await alertToBeVisible(page, translations.flash['local-code-saved']);

  await page.reload();
  await expect(savedCode).toBeVisible();

  // Run the restored code without editing it to verify its editable region.
  await focusEditor({ page, isMobile });
  await page.keyboard.press('Control+Enter');
  await expect(
    page.getByText(translations.learn['congratulations-code-passes'], {
      exact: true
    })
  ).toBeVisible();
});
