import { test, expect } from './fixtures/isolated-user';
import { clearEditor, focusEditor, getEditors } from './utils/editor';

const workshopChallengeUrl =
  '/learn/responsive-web-design-v9/workshop-cafe-menu/step-2';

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

test.use({ viewport: { width: 1080, height: 720 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'mobileAppModalDismissedAt',
      JSON.stringify(Date.now())
    );
  });
});

test('shows the XP earned in the lower jaw and adds it to the total on /learn', async ({
  page,
  browserName
}) => {
  await page.goto(workshopChallengeUrl);
  await focusEditor({ page, isMobile: false });
  await clearEditor({ page, browserName, isMobile: false });
  await getEditors(page).fill(workshopPassingSolution);
  await page.getByTestId('independentLowerJaw-check-button').click();
  await expect(page.getByTestId('xp-earned')).toHaveText('+5 XP');

  await page.getByTestId('independentLowerJaw-submit-button').click();
  await expect(page).toHaveURL(/workshop-cafe-menu\/step-3/);

  await page.goto('/learn');
  await expect(page.getByTestId('xp-total')).toHaveText('5 XP');
});
