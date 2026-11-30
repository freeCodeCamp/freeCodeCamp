import { expect, test } from '../../fixtures/isolated-user';
import type { Page } from '@playwright/test';
import translations from '../../../client/i18n/locales/english/translations.json';
import { alertToBeVisible } from '../../utils/alerts';

test.use({ userPreset: 'certified' });

// The certified account has earned these current and legacy certificates.
const expectedCertificateSlugs = [
  'a2-english-for-developers',
  'b1-english-for-developers',
  'responsive-web-design-v9',
  'javascript-v9',
  'front-end-development-libraries-v9',
  'foundational-c-sharp-with-microsoft',
  'python-programming-fundamentals',
  'algorithms-and-data-structures',
  'html-css-javascript',
  'python-v9',
  'relational-databases-v9',
  'back-end-development-and-apis-v9',
  'responsive-web-design',
  'javascript-algorithms-and-data-structures-v8',
  'front-end-development-libraries',
  'data-visualization',
  'relational-database-v8',
  'back-end-development-and-apis',
  'quality-assurance-v7',
  'scientific-computing-with-python-v7',
  'data-analysis-with-python-v7',
  'information-security-v7',
  'machine-learning-with-python-v7',
  'college-algebra-with-python-v8',
  'legacy-front-end',
  'javascript-algorithms-and-data-structures',
  'legacy-back-end',
  'legacy-data-visualization',
  'information-security-and-quality-assurance',
  'full-stack'
];

async function openCertificateFromProfile(page: Page, username: string) {
  const certificateLinks = page.getByRole('link', {
    name: /View.+Certification/
  });
  const expectedUrls = expectedCertificateSlugs
    .map(slug => `/certification/${username}/${slug}`)
    .sort();

  await expect
    .poll(() =>
      certificateLinks.evaluateAll(links =>
        links.map(link => link.getAttribute('href')).sort()
      )
    )
    .toEqual(expectedUrls);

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
    await page.goto(`/${newUsername}`);
    await expect(page).toHaveURL(`/${newUsername}`);

    await openCertificateFromProfile(page, newUsername.toLowerCase());
  });
});
