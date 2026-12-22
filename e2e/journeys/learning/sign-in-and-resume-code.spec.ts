import { test, expect } from '../../fixtures/isolated-user';

import translations from '../../../client/i18n/locales/english/translations.json';
import { focusEditor } from '../../utils/editor';
import { allowTrailingSlash } from '../../utils/url';

test.use({
  userPreset: 'new',
  storageState: { cookies: [], origins: [] }
});

test('a guest signs in and resumes working on their code', async ({
  isolatedPage: page,
  isolatedUser,
  isMobile
}) => {
  const challengeUrl =
    '/learn/responsive-web-design-v9/workshop-cafe-menu/step-2';
  const solution = '<h1>CAMPER CAFE</h1>';
  const savedHeading = page
    .getByTestId('editor-container-indexhtml')
    .getByText('<h1>CAMPER CAFE</h1>', { exact: true });
  const checkCode = page.getByRole('button', {
    name: translations.buttons['check-code'],
    exact: true
  });
  const submit = page.getByRole('button', {
    name: translations.buttons['submit-continue'],
    exact: true
  });
  const signIn = page.getByTestId('independentLowerJaw-signin-link');

  await page.goto(challengeUrl);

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

  await focusEditor({ page, isMobile });
  // The cursor starts in the empty editable region inside main.
  await page.keyboard.insertText(solution);
  await expect(savedHeading).toBeVisible();

  // Checking code saves the guest's draft locally, before they have an account session.
  await checkCode.click();
  await expect(submit).toBeVisible();
  await expect(checkCode).toHaveCount(0);
  await expect(signIn).toBeFocused();
  await signIn.click();

  await expect(page).toHaveURL(allowTrailingSlash('/learn'));
  await expect(
    page.getByRole('link', { name: translations.buttons.profile, exact: true })
  ).toHaveAttribute('href', `/${isolatedUser.username}`);

  await page.goto(challengeUrl);
  await expect(savedHeading).toBeVisible();
  await checkCode.click();
  await expect(
    page.getByText(translations.learn['congratulations-code-passes'], {
      exact: true
    })
  ).toBeVisible();
  await expect(submit).toBeFocused();
  await expect(signIn).toHaveCount(0);
});
