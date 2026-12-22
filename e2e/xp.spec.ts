import { type Page } from '@playwright/test';
import { test, expect } from './fixtures/isolated-user';
import { clearEditor, focusEditor, getEditors } from './utils/editor';

const workshopChallengeUrl =
  '/learn/responsive-web-design-v9/workshop-cafe-menu/step-2';
const projectChallengeUrl =
  '/learn/data-analysis-with-python/data-analysis-with-python-projects/mean-variance-standard-deviation-calculator';

const workshopPassingSolution = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Cafe Menu</title>
  </head>
  <body>
    <main>
      <h1>CAMPER CAFE</h1>
    </main>
  </body>
</html>`;

// The default 'new' preset starts with no completed challenges, so 0 XP.
test.use({ viewport: { width: 1080, height: 720 } });

// The mobile app modal covers the page on mobile user agents (Mobile Chrome /
// Mobile Safari projects), so dismiss it before every test.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'mobileAppModalDismissedAt',
      JSON.stringify(Date.now())
    );
  });
});

async function passWorkshopStep({
  page,
  browserName
}: {
  page: Page;
  browserName: string;
}) {
  await page.goto(workshopChallengeUrl);
  await focusEditor({ page, isMobile: false });
  await clearEditor({ page, browserName, isMobile: false });
  await getEditors(page).fill(workshopPassingSolution);
  await page.getByTestId('independentLowerJaw-check-button').click();
  await expect(
    page.getByTestId('independentLowerJaw-submission-hint')
  ).toBeVisible();
}

test('shows the XP earned in the lower jaw and adds it to the total on /learn', async ({
  page,
  browserName
}) => {
  await passWorkshopStep({ page, browserName });
  await expect(page.getByTestId('xp-earned')).toHaveText('+5 XP (5 XP total)');

  await page.getByTestId('independentLowerJaw-submit-button').click();
  await expect(page).toHaveURL(/workshop-cafe-menu\/step-3/);

  await page.goto('/learn');
  await expect(page.getByTestId('xp-total')).toHaveText('5 XP');
});

test('does not show XP for a challenge that was already completed', async ({
  page,
  browserName
}) => {
  await passWorkshopStep({ page, browserName });
  await page.getByTestId('independentLowerJaw-submit-button').click();
  await expect(page).toHaveURL(/workshop-cafe-menu\/step-3/);

  await passWorkshopStep({ page, browserName });
  await expect(page.getByTestId('xp-earned')).toBeHidden();
});

test('shows the XP earned in the completion modal', async ({ page }) => {
  await page.goto(projectChallengeUrl);
  await page.getByLabel('Solution Link').fill('https://example.com');
  await page
    .getByRole('button', { name: "I've completed this challenge" })
    .click();

  await expect(page.getByTestId('xp-earned')).toHaveText('+5 XP (5 XP total)');
});
