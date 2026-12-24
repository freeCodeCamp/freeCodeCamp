import { test, expect } from './fixtures/isolated-user';
import { clearEditor, focusEditor, getEditors } from './utils/editor';

const workshopChallengeUrl =
  '/learn/responsive-web-design-v9/workshop-cafe-menu/step-2';
const penguinChallengeUrl =
  '/learn/2022/responsive-web-design/learn-css-transforms-by-building-a-penguin/step-4';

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

test.use({
  userPreset: 'certified',
  viewport: { width: 1080, height: 720 }
});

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

test('Editor is focused on load', async ({ page }) => {
  await page.goto(workshopChallengeUrl);

  await expect(getEditors(page)).toBeFocused();
});

test('Checks hotkeys when instruction is focused', async ({
  page,
  browserName
}) => {
  await page.goto(workshopChallengeUrl);

  const editor = getEditors(page);
  const description = page.locator('#description');
  await focusEditor({ page, isMobile: false });
  await clearEditor({ page, browserName, isMobile: false });
  await editor.fill(workshopPassingSolution);
  await description.click();

  if (browserName === 'webkit') {
    await page.keyboard.press('Meta+Enter');
  } else {
    await page.keyboard.press('Control+Enter');
  }

  await expect(
    page.getByTestId('independentLowerJaw-check-button')
  ).not.toBeFocused();
});

test('Hint text should not contain placeholders `fcc-expected`', async ({
  page,
  browserName
}) => {
  await page.goto(penguinChallengeUrl);

  const editor = getEditors(page);
  // The viewport is fixed to desktop width, so the desktop layout is shown
  // even on the mobile projects.
  await focusEditor({ page, isMobile: false });
  await clearEditor({ page, browserName, isMobile: false });
  await editor.fill(
    'body{background:linear-gradient(45deg, rgb(118, 201, 255), rgb(247, 255, 222));margin:0;padding:0;width:5%;height:100vh}'
  );

  await page.getByTestId('independentLowerJaw-check-button').click();

  const hintDescription = page.getByTestId('independentLowerJaw-failing-hint');
  await expect(hintDescription).toContainText(
    'You should give body a width of 100%, but found 5%',
    { useInnerText: true }
  );
});
