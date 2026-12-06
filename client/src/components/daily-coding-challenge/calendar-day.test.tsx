// @vitest-environment jsdom

import React from 'react';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import CalendarDay from './calendar-day';
import { truncate } from './helpers';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key
  })
}));

describe('DailyCodingChallengeCalendarDay', () => {
  const defaultProps = {
    dayNumber: 11,
    date: '2026-08-11',
    challengeNumber: 1,
    isAvailable: true,
    title: 'Find the Missing Number',
    completedLanguages: []
  };

  it('includes the date, challenge number and title in the accessible name', () => {
    render(<CalendarDay {...defaultProps} />);

    const link = screen.getByRole('link');

    expect(link).toHaveAccessibleName(/August 11/i);
    expect(link).toHaveAccessibleName(/#1\b/);
    expect(link).toHaveAccessibleName(/Find the Missing Number/i);
  });

  it('includes completion status in the accessible name', () => {
    render(
      <CalendarDay {...defaultProps} completedLanguages={['javascript']} />
    );

    const link = screen.getByRole('link');

    expect(link).toHaveAccessibleName(/icons\.passed/);
    expect(link).not.toHaveAccessibleName(/icons\.not-passed/);
  });

  it('includes completed languages in the accessible name', () => {
    render(
      <CalendarDay
        {...defaultProps}
        completedLanguages={['javascript', 'python']}
      />
    );

    const link = screen.getByRole('link');

    expect(link).toHaveAccessibleName(/JavaScript/i);
    expect(link).toHaveAccessibleName(/Python/i);
  });

  it('provides the full title when visually truncated', () => {
    const longTitle =
      'This is a very long daily coding challenge title that should be visually truncated';

    render(<CalendarDay {...defaultProps} title={longTitle} />);

    const link = screen.getByRole('link');
    const truncatedTitle = screen.getByText(truncate(longTitle));

    expect(truncate(longTitle)).not.toBe(longTitle);

    expect(link).toHaveAccessibleName(expect.stringContaining(longTitle));

    expect(truncatedTitle).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders unavailable days as disabled buttons', () => {
    render(<CalendarDay {...defaultProps} isAvailable={false} />);

    const button = screen.getByRole('button');

    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleName(/August 11/i);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
