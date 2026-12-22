import { test, expect } from '../../fixtures/isolated-user';
import translations from '../../../client/i18n/locales/english/translations.json';
import { clearEditor, focusEditor } from '../../utils/editor';
import { allowTrailingSlash } from '../../utils/url';

test.use({ userPreset: 'new' });

test('a learner completes a challenge and keeps their progress after reloading', async ({
  page,
  isMobile,
  browserName
}) => {
  const block = 'learn-html-by-building-a-cat-photo-app';
  const blockTitle = 'Learn HTML by Building a Cat Photo App';
  const curriculumUrl = `/learn/2022/responsive-web-design/#${block}`;
  const challengeUrl = `/learn/2022/responsive-web-design/${block}`;
  const steps = page.getByRole('navigation', {
    name: translations.aria['steps-for'].replace('{{blockTitle}}', blockTitle),
    exact: true
  });

  await page.goto(curriculumUrl);

  await steps
    .getByRole('link', {
      name: `${translations.aria.step} 1 ${translations.icons['not-passed']}`,
      exact: true
    })
    .click();
  await expect(page).toHaveURL(allowTrailingSlash(`${challengeUrl}/step-1`));

  const projectPreview = page.getByRole('dialog', {
    name: translations.learn['project-preview-title'],
    exact: true
  });
  await projectPreview
    .getByRole('button', {
      name: translations.buttons['start-coding'],
      exact: true
    })
    .click();
  await expect(projectPreview).toBeHidden();

  await focusEditor({ page, isMobile });
  await clearEditor({ page, browserName, isMobile });
  await page.keyboard.insertText('<h1>CatPhotoApp</h1>');

  await page
    .getByRole('button', { name: translations.buttons['check-code'] })
    .click();
  await expect(
    page.getByText(translations.learn['congratulations-code-passes'], {
      exact: true
    })
  ).toBeVisible();

  await page
    .getByRole('button', {
      name: translations.buttons['submit-continue'],
      exact: true
    })
    .click();
  await expect(page).toHaveURL(allowTrailingSlash(`${challengeUrl}/step-2`));

  await page.goto(curriculumUrl);
  await page.reload();

  await expect(
    steps.getByRole('link', {
      name: `${translations.aria.step} 1 ${translations.icons.passed}`,
      exact: true
    })
  ).toBeVisible();
  await expect(
    steps.getByRole('link', {
      name: `${translations.aria.step} 2 ${translations.icons['not-passed']}`,
      exact: true
    })
  ).toBeVisible();
});
