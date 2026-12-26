import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import DailyCodingChallengeCalendarDay from './calendar-day';

describe('<DailyCodingChallengeCalendarDay />', () => {
  const longTitle =
    'A Very Long Daily Coding Challenge Title That Should Be Truncated';

  it('preserves disabled button and aria-label for unavailable days', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={15}
        date='2026-07-15'
        isAvailable={false}
      />
    );

    const button = screen.getByRole('button', {
      name: 'July 15, (aria.not-available)'
    });
    expect(button).toBeDisabled();
  });

  it('includes date, number, full title, and not-passed status in accessible name for incomplete challenges while hiding truncated title', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={15}
        date='2026-07-15'
        challengeNumber={42}
        title={longTitle}
        isAvailable={true}
        completedLanguages={[]}
      />
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/learn/daily-coding-challenge/07-15');
    expect(link).toHaveAccessibleName(
      `July 15, #42 ${longTitle} icons.not-passed`
    );

    const truncatedTitle = screen.getByText(
      'A Very Long Daily Coding Challenge ...'
    );
    expect(truncatedTitle).toHaveAttribute('aria-hidden', 'true');
  });

  it('announces passed status and JavaScript when completed only in JavaScript', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={15}
        date='2026-07-15'
        challengeNumber={42}
        title='Short Title'
        isAvailable={true}
        completedLanguages={['javascript']}
      />
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAccessibleName(
      'July 15, #42 Short Title icons.passed JavaScript'
    );
    expect(link.textContent).not.toContain('Python');
  });

  it('announces passed status and Python when completed only in Python', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={15}
        date='2026-07-15'
        challengeNumber={42}
        title='Short Title'
        isAvailable={true}
        completedLanguages={['python']}
      />
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAccessibleName(
      'July 15, #42 Short Title icons.passed Python'
    );
    expect(link.textContent).not.toContain('JavaScript');
  });

  it('announces passed status and both languages when completed in JavaScript and Python', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={15}
        date='2026-07-15'
        challengeNumber={42}
        title='Short Title'
        isAvailable={true}
        completedLanguages={['javascript', 'python']}
      />
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAccessibleName(
      'July 15, #42 Short Title icons.passed JavaScript Python'
    );
  });
});
