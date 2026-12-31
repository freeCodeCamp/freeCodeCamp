import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import CalendarDay from './calendar-day';

const title = 'A challenge title that is long enough to be truncated';

const renderDay = (completedLanguages: string[] = []) =>
  render(
    <CalendarDay
      dayNumber={11}
      date='2026-08-11'
      challengeNumber={5}
      title={title}
      completedLanguages={completedLanguages}
      isAvailable={true}
    />
  );

describe('<DailyCodingChallengeCalendarDay />', () => {
  it.each([
    { languages: [], status: 'icons.not-passed' },
    { languages: ['javascript'], status: 'icons.passed JavaScript' },
    { languages: ['python'], status: 'icons.passed Python' },
    {
      languages: ['javascript', 'python'],
      status: 'icons.passed JavaScript Python'
    }
  ])(
    'describes the challenge in the link name when completed in $languages',
    ({ languages, status }) => {
      renderDay(languages);

      expect(screen.getByRole('link')).toHaveAccessibleName(
        `August 11, #5 ${title} ${status}`
      );
    }
  );

  it('only announces the date and availability of unavailable days', () => {
    render(<CalendarDay dayNumber={11} date='2026-08-11' title={title} />);

    expect(screen.getByRole('button')).toBeDisabled();
    expect(screen.getByRole('button')).toHaveAccessibleName(
      'August 11, (aria.not-available)'
    );
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
