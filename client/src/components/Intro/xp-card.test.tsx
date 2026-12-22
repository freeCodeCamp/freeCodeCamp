import React from 'react';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';

import i18nTestConfig from '../../../i18n/config-for-tests';
import translations from '../../../i18n/locales/english/translations.json';
import XpCard from './xp-card';

vi.unmock('react-i18next');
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
  it("shows the user's formatted total XP", () => {
    render(
      <I18nextProvider i18n={i18nTestConfig}>
        <XpCard />
      </I18nextProvider>
    );

    expect(screen.getByText('1,250 XP')).toBeInTheDocument();
  });
});
