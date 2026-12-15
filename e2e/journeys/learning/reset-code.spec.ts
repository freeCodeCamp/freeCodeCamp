import { test, expect } from '../../fixtures/isolated-user';

import translations from '../../../client/i18n/locales/english/translations.json';
import { clearEditor, focusEditor } from '../../utils/editor';

test.use({ userPreset: 'new' });

test('a learner resets saved code and keeps the reset after reloading', async ({
  page,
  isMobile,
  browserName
}) => {
  const editor = page.getByTestId('editor-container-indexhtml');
  const initialCode = editor.getByText('<h2>Cat Photos</h2>', { exact: true });
  const discardedCode = editor.getByText('Only Dogs', { exact: true });
  const failingHint = page.getByText(
    'Your p element should have an opening tag'
  );
  const checkCode = page.getByRole('button', {
    name: translations.buttons['check-code'],
    exact: true
  });

  await page.goto(
    '/learn/responsive-web-design-v9/workshop-cat-photo-app/step-3'
  );

  if (isMobile) {
    const appPrompt = page.getByRole('dialog').filter({
      has: page.getByRole('heading', {
        name: translations['mobile-app-modal'].heading,
        exact: true
      })
    });
    await appPrompt
      .getByRole('button', {
        name: translations['mobile-app-modal']['do-not-show'],
        exact: true
      })
      .click();
    await expect(appPrompt).toBeHidden();
  }

  await expect(initialCode).toBeVisible();

  await focusEditor({ page, isMobile });
  await clearEditor({ page, browserName, isMobile });
  await page.keyboard.insertText('Only Dogs');
  await expect(discardedCode).toBeVisible();

  // Checking code saves the draft, even when its tests fail.
  await checkCode.click();
  await expect(failingHint).toBeVisible();
  await page.reload();
  await expect(discardedCode).toBeVisible();

  await checkCode.click();
  await expect(failingHint).toBeVisible();
  await page
    .getByRole('button', { name: translations.buttons.reset, exact: true })
    .click();

  const resetDialog = page.getByRole('dialog', {
    name: translations.learn.reset,
    exact: true
  });
  await resetDialog
    .getByRole('button', {
      name: translations.buttons['reset-lesson'],
      exact: true
    })
    .click();
  await expect(resetDialog).toBeHidden();
  await expect(initialCode).toBeVisible();
  await expect(discardedCode).toBeHidden();
  await expect(failingHint).toBeHidden();
  await expect(checkCode).toBeVisible();

  await page.reload();
  await expect(initialCode).toBeVisible();
  await expect(discardedCode).toBeHidden();
});
