import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import DailyCodingChallengeCalendarDay from './calendar-day';
import { truncate } from './helpers';

describe('<DailyCodingChallengeCalendarDay />', () => {
  const longTitle =
    'A Very Long Daily Coding Challenge Title That Should Be Truncated Visually';

  it('renders unavailable days as disabled buttons with date and not-available label', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={11}
        date='2026-08-11'
        isAvailable={false}
      />
    );

    const button = screen.getByRole('button', {
      name: 'August 11, (aria.not-available)'
    });
    expect(button).toBeDisabled();
    expect(screen.getByText('11')).toHaveAttribute('aria-hidden', 'true');
  });

  it('includes date, challenge number, full title, and incomplete status in accessible name without announcing truncated title twice', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={11}
        date='2026-08-11'
        challengeNumber={42}
        title={longTitle}
        isAvailable={true}
        completedLanguages={[]}
      />
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/learn/daily-coding-challenge/08-11');
    expect(link).toHaveAccessibleName(
      `August 11 #42 ${longTitle} icons.not-passed`
    );

    const truncatedEl = screen.getByText(truncate(longTitle));
    expect(truncatedEl).toHaveAttribute('aria-hidden', 'true');
  });

  it('includes JavaScript in accessible name when completed in JavaScript only', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={11}
        date='2026-08-11'
        challengeNumber={42}
        title={longTitle}
        isAvailable={true}
        completedLanguages={['javascript']}
      />
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAccessibleName(
      `August 11 #42 ${longTitle} icons.passed JavaScript`
    );
  });

  it('includes Python in accessible name when completed in Python only', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={11}
        date='2026-08-11'
        challengeNumber={42}
        title={longTitle}
        isAvailable={true}
        completedLanguages={['python']}
      />
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAccessibleName(
      `August 11 #42 ${longTitle} icons.passed Python`
    );
  });

  it('includes both JavaScript and Python in accessible name when completed in both languages', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={11}
        date='2026-08-11'
        challengeNumber={42}
        title={longTitle}
        isAvailable={true}
        completedLanguages={['javascript', 'python']}
      />
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAccessibleName(
      `August 11 #42 ${longTitle} icons.passed JavaScript Python`
    );
  });
});
