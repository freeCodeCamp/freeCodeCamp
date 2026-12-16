import { test, expect } from './fixtures/isolated-user';

import translations from '../client/i18n/locales/english/translations.json';
import {
  currentCertifications,
  legacyCertifications as legacyCerts
} from '@freecodecamp/shared/config/certification-settings';
import { alertToBeVisible } from './utils/alerts';

test.use({ userPreset: 'certified' });

// In order to claim the Full-Stack cert, the user needs to complete 6 certs.
// Instead of simulating 6 cert claim flows,
// we use the data of Certified User but remove the Full-Stack cert.
test.describe('Settings - Certified User without Full-Stack Certification', () => {
  test.use({ userOverrides: { isFullStackCert: false } });

  test.beforeEach(async ({ page }) => {
    await page.goto('/settings');
  });

  test('should allow claiming Full-Stack cert if the user has completed all requirements', async ({
    page,
    isolatedUser
  }) => {
    const claimButton = page.getByRole('button', {
      name: 'Claim Certification Legacy Full-Stack'
    });
    const showButton = page.getByRole('link', {
      name: 'Show Certification Legacy Full-Stack'
    });

    await expect(claimButton).toBeVisible();
    await expect(claimButton).toBeEnabled();
    await claimButton.click();

    await alertToBeVisible(
      page,
      `@${isolatedUser.username}, you have successfully claimed the Legacy Full-Stack Certification! Congratulations on behalf of the freeCodeCamp.org team!`
    );
    await expect(claimButton).toBeHidden();
    await expect(showButton).toBeVisible();
    await expect(showButton).toHaveAttribute(
      'href',
      `/certification/${isolatedUser.username}/full-stack`
    );
  });
});

test.describe('Setting - Hash Navigation', () => {
  test('should scroll to certification sections when navigating with hash', async ({
    page
  }) => {
    const allCerts = [...currentCertifications, ...legacyCerts];
    for (const certSlug of allCerts) {
      await page.goto(`/settings#cert-${certSlug}`);

      // Wait for scroll animation
      await page.waitForTimeout(300);

      const certHeading = page.getByRole('heading', {
        name: translations.certification.title[certSlug],
        exact: true
      });

      await expect(certHeading).toBeInViewport();
      await expect(page).toHaveURL(new RegExp(`#cert-${certSlug}$`));
    }
  });

  test('should preserve hash fragment and scroll to settings sections on direct load', async ({
    page
  }) => {
    const sections = [
      {
        hash: '#cert-a2-english-for-developers',
        heading: translations.certification.title['a2-english-for-developers']
      },
      {
        hash: '#certifications',
        heading: translations.settings.headings.certs
      },
      {
        hash: '#danger-zone',
        heading: translations.settings.danger.heading
      }
    ];

    for (const { hash, heading } of sections) {
      await page.goto('about:blank');
      await page.goto(`/settings${hash}`);

      const sectionHeading = page.getByRole('heading', {
        name: heading,
        exact: true
      });

      await expect(sectionHeading).toBeInViewport();
      // Wait past the 500ms scroll animation so scrollSpy/hashSpy settles
      await page.waitForTimeout(700);
      await expect(sectionHeading).toBeInViewport();
      await expect(page).toHaveURL(new RegExp(`${hash}$`));
    }
  });
});
