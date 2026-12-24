import { test, expect } from '../../fixtures/isolated-user';
import translations from '../../../client/i18n/locales/english/translations.json';

test.use({ userPreset: 'development' });

test.beforeEach(async ({ page, isolatedUser }) => {
  await page.goto(`/${isolatedUser.username}`);
  await page.getByRole('button', { name: 'Edit my profile' }).click();
});

test('a user can choose an available username and keep it after refreshing', async ({
  page,
  isolatedUser,
  createUser
}) => {
  const otherUser = await createUser();
  const newUsername = `Camper-${isolatedUser.email.split('@')[0]}`;
  const savedUsername = newUsername.toLowerCase();
  const usernameInput = page.getByLabel(translations.settings.labels.username);
  const saveButton = page.getByRole('button', {
    name: translations.settings.labels.username
  });

  await usernameInput.fill(otherUser.username.toUpperCase());
  await expect(
    page.getByText(translations.settings.username.unavailable, { exact: true })
  ).toBeVisible();
  await expect(saveButton).toBeDisabled();

  await usernameInput.fill(newUsername);
  await expect(saveButton).toBeEnabled();
  await saveButton.click();

  await expect(page).toHaveURL(`/${newUsername}`);
  await page.reload();

  await expect(
    page.getByRole('heading', { name: `@${savedUsername}`, exact: true })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Edit my profile' }).click();
  await expect(usernameInput).toHaveValue(savedUsername);
});
