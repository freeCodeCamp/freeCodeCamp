import { test, expect } from '../../fixtures/isolated-user';

import translations from '../../../client/i18n/locales/english/translations.json';
import { allowTrailingSlash } from '../../utils/url';

test.use({ userPreset: 'new' });

test('a learner submits a project and can find its saved solution', async ({
  page
}) => {
  const projectTitle = 'Mean-Variance-Standard Deviation Calculator';
  const solutionUrl =
    'https://example.com/mean-variance-standard-deviation-calculator';
  const projectBlock =
    '/learn/data-analysis-with-python/data-analysis-with-python-projects';

  await page.goto(
    `${projectBlock}/mean-variance-standard-deviation-calculator`
  );
  await page.getByLabel(translations.learn['solution-link']).fill(solutionUrl);
  await page
    .getByRole('button', {
      name: translations.learn['i-completed'],
      exact: true
    })
    .click();

  const completionDialog = page.getByRole('dialog').filter({
    has: page.getByTestId('completion-success-icon')
  });
  await completionDialog
    .getByRole('button', {
      name: translations.buttons['submit-and-go']
    })
    .click();
  await expect(page).toHaveURL(
    allowTrailingSlash(`${projectBlock}/demographic-data-analyzer`)
  );

  await page.goto('/settings');
  await page.reload();

  const project = page.getByRole('row').filter({
    has: page.getByRole('link', { name: projectTitle, exact: true })
  });
  await expect(
    project.getByRole('link', { name: translations.buttons.view })
  ).toHaveAttribute('href', solutionUrl);
});
