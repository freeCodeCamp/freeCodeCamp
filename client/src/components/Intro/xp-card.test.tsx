import React from 'react';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';

import i18nTestConfig from '../../../i18n/config-for-tests';
import translations from '../../../i18n/locales/english/translations.json';
import XpCard from './xp-card';

vi.unmock('react-i18next');
vi.mock('@growthbook/growthbook-react', () => ({
  useFeature: () => ({ on: true })
}));
vi.mock('../../utils/xp', async importOriginal => ({
  ...(await importOriginal<typeof import('../../utils/xp')>()),
  useXp: () => 1250
}));

i18nTestConfig.addResourceBundle(
  'en',
  'translations',
  translations,
  true,
  true
);

describe('<XpCard />', () => {
  const renderXpCard = () =>
    render(
      <I18nextProvider i18n={i18nTestConfig}>
        <XpCard />
      </I18nextProvider>
    );

  // 1,250 XP is level 7, 200 of the 350 XP needed for level 8 (1,400 XP).
  it("shows the user's level, XP and progress towards the next level", () => {
    renderXpCard();

    expect(screen.getByText('Level 7')).toBeInTheDocument();
    expect(screen.getByText('1,250 XP')).toBeInTheDocument();
    expect(screen.getByText('Next level: 1,400 XP')).toBeInTheDocument();

    const progressBar = screen.getByRole('progressbar');
    expect(progressBar).toHaveAttribute('aria-valuenow', '200');
    expect(progressBar).toHaveAttribute('aria-valuemax', '350');
  });
});
