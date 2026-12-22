import { test, expect } from './fixtures/isolated-user';
import translations from '../client/i18n/locales/english/translations.json';

test.use({ userPreset: 'certified' });

test.describe('Module reset', () => {
  test.skip(
    ({ viewport }) => viewport !== null && viewport.width < 768,
    'Block reset controls are hidden below 768px.'
  );

  test.beforeEach(async ({ page }) => {
    await page.goto('/learn/2022/responsive-web-design');
  });

  test('persists a block reset without clearing another block', async ({
    page
  }) => {
    const blockTitle = 'Learn HTML by Building a Cat Photo App';
    const otherBlockTitle = 'Learn Basic CSS by Building a Cafe Menu';
    const completedBlock = page.getByRole('button', {
      name: new RegExp(`^${blockTitle}\\s*, ${translations.learn.completed}$`)
    });
    const otherCompletedBlock = page.getByRole('button', {
      name: new RegExp(
        `^${otherBlockTitle}\\s*, ${translations.learn.completed}$`
      )
    });
    const resetBlock = page.getByRole('button', {
      name: new RegExp(
        `^${blockTitle}\\s*, ${translations.learn['not-started']}$`
      )
    });

    await expect(completedBlock).toBeVisible();
    await expect(otherCompletedBlock).toBeVisible();

    await completedBlock.hover();
    await page
      .getByRole('button', {
        name: translations.learn['reset-progress-aria-block'].replace(
          '{{blockLabel}}',
          blockTitle
        ),
        exact: true
      })
      .click();

    const dialog = page.getByRole('dialog', {
      name: translations.learn['reset-progress-heading'].replace(
        '{{label}}',
        blockTitle
      ),
      exact: true
    });
    await expect(dialog).toBeVisible();

    await dialog
      .getByRole('textbox')
      .fill(translations.learn['reset-progress-verify']);

    await dialog
      .getByRole('button', {
        name: translations.learn['reset-progress-confirm']
      })
      .click();

    await expect(
      dialog.getByText(
        translations.learn['reset-progress-success'].replace(
          '{{label}}',
          blockTitle
        ),
        { exact: true }
      )
    ).toBeVisible();

    await dialog
      .getByRole('button', {
        name: translations.learn['reset-progress-dismiss']
      })
      .click();

    await expect(dialog).toBeHidden();
    await expect(resetBlock).toBeVisible();

    await page.reload();

    // Wait for saved account progress before checking the empty block state.
    await expect(otherCompletedBlock).toBeVisible();
    await expect(resetBlock).toBeVisible();
  });
});
