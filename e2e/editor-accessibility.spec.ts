import { test, expect } from '@playwright/test';

import { focusEditor, getEditors } from './utils/editor';

const cssLecture =
  '/learn/responsive-web-design-v9/lecture-what-is-css/what-is-css';
const workshop =
  '/learn/responsive-web-design-v9/workshop-curriculum-outline/step-5';
const lab =
  '/learn/responsive-web-design-v9/lab-business-card/design-a-business-card';

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async ({ page }) => {
  // Keep the mobile app promotion from covering the editor.
  await page.addInitScript(() => {
    localStorage.setItem(
      'mobileAppModalDismissedAt',
      JSON.stringify(Date.now())
    );
  });
});

test('lecture accessibility can be toggled, shared between examples and restored after reloading', async ({
  page,
  isMobile
}) => {
  await page.goto(cssLecture);
  await page
    .getByRole('button', { name: /interactive editor/i })
    .press('Enter');

  const firstEditor = getEditors(page).first();
  await expect(firstEditor).toHaveAccessibleName(
    /index.html editor content. Press (Ctrl|Command)\+E to enable accessibility mode\./
  );
  await firstEditor.press('Control+e');
  await expect(firstEditor).toBeFocused();
  await expect(firstEditor).toHaveAccessibleName(
    /Accessibility mode set to 'on'/
  );
  // Desktop screen reader mode exposes code through the textarea. Android
  // instead keeps only the current word there to support its input method.
  if (!isMobile) {
    await expect(firstEditor).toHaveValue(/<nav class="navbar">/);
  }

  const secondEditor = getEditors(page).nth(1);
  await secondEditor.focus();
  await expect(secondEditor).toHaveAccessibleName(
    /Accessibility mode set to 'on'/
  );

  await page
    .getByRole('tab', { name: 'styles.css', exact: true })
    .first()
    .click();
  const cssEditor = page.getByRole('textbox', {
    name: /styles.css editor content/
  });
  await cssEditor.focus();
  await expect(cssEditor).toHaveAccessibleName(
    /Accessibility mode set to 'on'/
  );
  if (!isMobile) {
    await expect(cssEditor).toHaveValue(/box-sizing: border-box/);
  }

  await page.reload();
  await firstEditor.focus();
  await expect(firstEditor).toHaveAccessibleName(
    /Accessibility mode set to 'on'/
  );
  if (!isMobile) {
    await expect(firstEditor).toHaveValue(/<nav class="navbar">/);
    await firstEditor.press('ArrowRight');
    await expect(firstEditor).toBeFocused();
    await expect(firstEditor).toHaveJSProperty('selectionStart', 1);
    await firstEditor.press('ArrowLeft');
    await expect(firstEditor).toHaveJSProperty('selectionStart', 0);
    const secondLineStart = (await firstEditor.inputValue()).indexOf('\n') + 1;
    await firstEditor.press('ArrowDown');
    await expect(firstEditor).toHaveJSProperty(
      'selectionStart',
      secondLineStart
    );
    await firstEditor.press('ArrowUp');
    await expect(firstEditor).toHaveJSProperty('selectionStart', 0);
  }

  await firstEditor.press('Control+e');
  await expect(firstEditor).toBeFocused();
  await expect(firstEditor).toHaveAccessibleName(
    /to enable accessibility mode/
  );
  await page.reload();
  await expect(firstEditor).toHaveAccessibleName(
    /to enable accessibility mode/
  );
});

test('workshops, lectures and labs share the accessibility preference', async ({
  page,
  isMobile
}) => {
  await page.goto(workshop);
  await focusEditor({ page, isMobile });
  await getEditors(page).press('Control+e');
  await expect(getEditors(page)).toBeFocused();
  await expect(getEditors(page)).toHaveAccessibleName(
    /Accessibility mode set to 'on'/
  );

  await page.goto(cssLecture);
  await page
    .getByRole('button', { name: /interactive editor/i })
    .press('Enter');
  await expect(getEditors(page).first()).toHaveAccessibleName(
    /Accessibility mode set to 'on'/
  );
  await getEditors(page).first().press('Control+e');

  await page.goto(lab);
  if (isMobile)
    await page.getByRole('tab', { name: 'Code', exact: true }).press('Enter');
  const editor = getEditors(page).first();
  await expect(editor).toHaveAccessibleName(/to enable accessibility mode/);
  await editor.press('Control+e');
  await expect(editor).toBeFocused();
  await expect(editor).toHaveAccessibleName(/Accessibility mode set to 'on'/);

  await page.goto(workshop);
  await expect(getEditors(page)).toHaveAccessibleName(
    /Accessibility mode set to 'on'/
  );
});

for (const lecture of [
  'lecture-understanding-html-attributes/what-is-html',
  'lecture-accessible-media-elements/what-are-some-ways-to-make-web-applications-keyboard-accessible'
]) {
  test(`HTML lecture restores accessibility after a reload: ${lecture}`, async ({
    page,
    isMobile
  }) => {
    await page.goto(`/learn/responsive-web-design-v9/${lecture}`);
    await page
      .getByRole('button', { name: /interactive editor/i })
      .press('Enter');
    const editor = getEditors(page).first();
    await editor.press('Control+e');

    await page.reload();
    await editor.focus();
    await expect(editor).toHaveAccessibleName(/Accessibility mode set to 'on'/);
    if (!isMobile) await expect(editor).not.toHaveValue('');
    await expect(editor).not.toHaveAccessibleName(/(?:Alt|Option)\+F1/);
  });
}
