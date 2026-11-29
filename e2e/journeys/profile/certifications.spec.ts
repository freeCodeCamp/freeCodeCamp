import { expect, test } from '../../fixtures/isolated-user';
import type { Page } from '@playwright/test';
import translations from '../../../client/i18n/locales/english/translations.json';
import { alertToBeVisible } from '../../utils/alerts';

test.use({ userPreset: 'certified' });

async function openCertificateFromProfile(page: Page, username: string) {
  await page
    .getByRole('link', {
      name: translations.buttons['view-cert-title'].replace(
        '{{certTitle}}',
        translations.certification.title['responsive-web-design-cert']
      ),
      exact: true
    })
    .click();

  await expect(page).toHaveURL(
    `/certification/${username}/responsive-web-design`
  );
  await expect(
    page.locator('[data-testid="cert-wrapper"]').getByRole('heading', {
      name: translations.certification.title['responsive-web-design'],
      exact: true
    })
  ).toBeVisible();
}

test.describe('Opening certifications from a profile', () => {
  test('opens an earned certificate for a lowercase username', async ({
    page,
    isolatedUser
  }) => {
    await page.goto(`/${isolatedUser.username}`);

    await openCertificateFromProfile(page, isolatedUser.username);
  });

  test('opens an earned certificate after changing to a mixed-case username', async ({
    page,
    isolatedUser
  }) => {
    await page.goto(`/${isolatedUser.username}`);

    await page.getByRole('button', { name: 'Edit my profile' }).click();

    const newUsername = `CertifiedBoozer-${isolatedUser.email.split('@')[0]}`;
    await page.getByLabel('Username').fill(newUsername);
    await page
      .getByRole('button', { name: 'Save Username', exact: true })
      .click();
    await alertToBeVisible(
      page,
      translations.flash['username-updated'].replace(
        '{{username}}',
        newUsername
      )
    );
    await page.goto(`/${newUsername.toLowerCase()}`);

    await openCertificateFromProfile(page, newUsername.toLowerCase());
  });
});
