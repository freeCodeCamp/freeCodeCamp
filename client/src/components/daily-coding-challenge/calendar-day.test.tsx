import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import i18nTestConfig from '../../../i18n/config-for-tests';
import translations from '../../../i18n/locales/english/translations.json';
import CalendarDay from './calendar-day';

vi.unmock('react-i18next');

i18nTestConfig.addResourceBundle(
  'en',
  'translations',
  translations,
  true,
  true
);

const availableDay = {
  dayNumber: 1,
  date: '2026-12-01',
  challengeNumber: 7,
  isAvailable: true,
  title: 'Reverse a String'
};

describe('<CalendarDay />', () => {
  describe('available day', () => {
    it('names an incomplete challenge by date, number, title and status', () => {
      render(<CalendarDay {...availableDay} completedLanguages={[]} />);

      expect(
        screen.getByRole('link', {
          name: 'December 1, #7, Reverse a String, Not completed'
        })
      ).toHaveAttribute('href', '/learn/daily-coding-challenge/12-01');
    });

    it('includes JavaScript when the challenge was completed in JavaScript', () => {
      render(
        <CalendarDay {...availableDay} completedLanguages={['javascript']} />
      );

      expect(screen.getByRole('link')).toHaveAccessibleName(
        'December 1, #7, Reverse a String, Completed, JavaScript'
      );
    });

    it('includes Python when the challenge was completed in Python', () => {
      render(<CalendarDay {...availableDay} completedLanguages={['python']} />);

      expect(screen.getByRole('link')).toHaveAccessibleName(
        'December 1, #7, Reverse a String, Completed, Python'
      );
    });

    it('includes both languages when the challenge was completed in both', () => {
      render(
        <CalendarDay
          {...availableDay}
          completedLanguages={['javascript', 'python']}
        />
      );

      expect(screen.getByRole('link')).toHaveAccessibleName(
        'December 1, #7, Reverse a String, Completed, JavaScript, Python'
      );
    });

    it('exposes a long title in full, once, while still showing it truncated', () => {
      const longTitle =
        'Find the Longest Palindromic Substring in a Very Long String';

      render(<CalendarDay {...availableDay} title={longTitle} />);

      const link = screen.getByRole('link');
      // An exact match, so the truncated title is not announced as well.
      expect(link).toHaveAccessibleName(
        `December 1, #7, ${longTitle}, Not completed`
      );
      expect(
        within(link).getByText('Find the Longest Palindromic Substr...')
      ).toBeInTheDocument();
      expect(within(link).queryByText(longTitle)).not.toBeInTheDocument();
    });
  });

  describe('unavailable day', () => {
    it('renders a disabled button named by the date only', () => {
      render(<CalendarDay dayNumber={2} date='2026-12-02' />);

      expect(
        screen.getByRole('button', { name: 'December 2, (Not available)' })
      ).toBeDisabled();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });
  });
});
