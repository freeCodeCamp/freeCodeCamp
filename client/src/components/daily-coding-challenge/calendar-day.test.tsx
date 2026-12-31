import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import DailyCodingChallengeCalendarDay from './calendar-day';
import { truncate } from './helpers';

const LONG_TITLE =
  'A Very Long Daily Coding Challenge Title That Gets Truncated Visually';

describe('<DailyCodingChallengeCalendarDay />', () => {
  it('announces date, challenge number, full untruncated title, and not-passed status for incomplete challenges', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={11}
        date='2026-08-11'
        challengeNumber={42}
        title={LONG_TITLE}
        isAvailable={true}
        completedLanguages={[]}
      />
    );

    const link = screen.getByRole('link');
    const expectedName = `August 11 #42 ${LONG_TITLE} icons.not-passed`;

    expect(link).toHaveAccessibleName(expectedName);
    expect(link.getAttribute('aria-label')).toBeNull();
    expect(screen.getByText(truncate(LONG_TITLE))).toBeInTheDocument();
    expect(link.textContent).not.toContain('JavaScript');
    expect(link.textContent).not.toContain('Python');
    expect(screen.getByTestId('green-not-completed')).toBeInTheDocument();
  });

  it('announces passed status and JavaScript when completed in JavaScript only', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={11}
        date='2026-08-11'
        challengeNumber={42}
        title={LONG_TITLE}
        isAvailable={true}
        completedLanguages={['javascript']}
      />
    );

    const link = screen.getByRole('link');

    expect(link).toHaveAccessibleName(
      `August 11 #42 ${LONG_TITLE} icons.passed JavaScript`
    );
    expect(link.textContent).not.toContain('Python');
  });

  it('announces passed status and Python when completed in Python only', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={11}
        date='2026-08-11'
        challengeNumber={42}
        title={LONG_TITLE}
        isAvailable={true}
        completedLanguages={['python']}
      />
    );

    const link = screen.getByRole('link');

    expect(link).toHaveAccessibleName(
      `August 11 #42 ${LONG_TITLE} icons.passed Python`
    );
    expect(link.textContent).not.toContain('JavaScript');
  });

  it('announces passed status and both languages when completed in JavaScript and Python', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={11}
        date='2026-08-11'
        challengeNumber={42}
        title={LONG_TITLE}
        isAvailable={true}
        completedLanguages={['javascript', 'python']}
      />
    );

    const link = screen.getByRole('link');

    expect(link).toHaveAccessibleName(
      `August 11 #42 ${LONG_TITLE} icons.passed JavaScript Python`
    );
  });

  it('preserves existing disabled button and aria-label for unavailable days', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={12}
        date='2026-08-12'
        isAvailable={false}
      />
    );

    const button = screen.getByRole('button');

    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleName('August 12, (aria.not-available)');
  });
});
