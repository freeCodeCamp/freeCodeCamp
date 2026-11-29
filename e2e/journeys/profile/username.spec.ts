import { test, expect } from '../../fixtures/isolated-user';
import translations from '../../../client/i18n/locales/english/translations.json';

test.use({ userPreset: 'development' });

test.beforeEach(async ({ page, isolatedUser }) => {
  await page.goto(`/${isolatedUser.username}`);
  await page.getByRole('button', { name: 'Edit my profile' }).click();
});

test('a user can change their username and keep it after refreshing', async ({
  page,
  isolatedUser
}) => {
  const newUsername = `Camper-${isolatedUser.email.split('@')[0]}`;
  const savedUsername = newUsername.toLowerCase();

  await page
    .getByLabel(translations.settings.labels.username)
    .fill(newUsername);
  await page
    .getByRole('button', { name: translations.settings.labels.username })
    .click();

  await expect(page).toHaveURL(`/${newUsername}`);
  await page.reload();

  await expect(
    page.getByRole('heading', { name: `@${savedUsername}`, exact: true })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Edit my profile' }).click();
  await expect(
    page.getByLabel(translations.settings.labels.username)
  ).toHaveValue(savedUsername);
});

test('a user cannot take another account’s username by changing its case', async ({
  page,
  isolatedUser,
  createUser
}) => {
  const otherUser = await createUser();

  await page
    .getByLabel(translations.settings.labels.username)
    .fill(otherUser.username.toUpperCase());

  await expect(
    page.getByText(translations.settings.username.unavailable, {
      exact: true
    })
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: translations.settings.labels.username })
  ).toBeDisabled();

  await page.reload();

  await expect(
    page.getByRole('heading', {
      name: `@${isolatedUser.username}`,
      exact: true
    })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Edit my profile' }).click();
  await expect(
    page.getByLabel(translations.settings.labels.username)
  ).toHaveValue(isolatedUser.username);
});
