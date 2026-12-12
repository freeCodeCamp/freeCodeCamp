import { test, expect } from '../../fixtures/isolated-user';
import translations from '../../../client/i18n/locales/english/translations.json';
import { alertToBeVisible } from '../../utils/alerts';

test.use({ userPreset: 'certified' });

test.describe('Portfolio item management', () => {
  test('keeps a portfolio item saved and then removed after reloading', async ({
    page,
    isolatedUser
  }) => {
    await page.goto(`/${isolatedUser.username}`);

    await page
      .getByRole('button', { name: translations.aria['add-portfolio'] })
      .click();
    await expect(
      page.getByLabel(translations.settings.labels.title)
    ).toBeVisible();

    await page
      .getByLabel(translations.settings.labels.title)
      .fill('My portfolio');
    await page
      .getByLabel(translations.settings.labels.url)
      .fill('https://my-portfolio.com');
    await page
      .getByLabel(translations.settings.labels.image)
      .fill(
        'https://cdn.freecodecamp.org/universal/favicons/favicon-32x32.png'
      );
    await page
      .getByLabel(translations.settings.labels.description)
      .fill('My description');

    const saveButton = page.getByRole('button', {
      name: translations.buttons['save-portfolio']
    });
    await expect(saveButton).toBeEnabled();
    await saveButton.click();

    await alertToBeVisible(page, 'We have updated your portfolio');

    await page.reload();

    const projectLink = page.getByRole('link', { name: /My portfolio/ });
    await expect(projectLink).toBeVisible();
    await expect(projectLink).toHaveAttribute(
      'href',
      'https://my-portfolio.com'
    );
    await expect(projectLink).toContainText('My description');

    await page
      .getByRole('button', { name: translations.aria['edit-portfolio'] })
      .click();
    await page
      .getByRole('button', { name: translations.buttons['remove-portfolio'] })
      .click();

    await alertToBeVisible(page, 'We have updated your portfolio');

    await page.reload();

    // Wait for the profile data before checking that the saved item is gone.
    await expect(
      page.getByRole('button', { name: translations.aria['add-portfolio'] })
    ).toBeVisible();
    await expect(projectLink).toHaveCount(0);
  });
});
