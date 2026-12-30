import React from 'react';
import { render, screen, configure } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import DailyCodingChallengeCalendarDay, {
  getCalendarDayAriaLabel
} from './calendar-day';

vi.mock('gatsby', () => ({
  Link: ({
    to,
    children,
    ...rest
  }: {
    to: string;
    children?: React.ReactNode;
  }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  )
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translationsByKey: Record<string, string> = {
        'aria.not-available': 'Not available',
        'learn.completed': 'Completed',
        'learn.not-completed': 'Not completed',
        'curriculum.catalog.topic.js': 'JavaScript',
        'curriculum.catalog.topic.python': 'Python',
        'icons.passed': 'Passed',
        'icons.not-passed': 'Not Passed'
      };
      return translationsByKey[key] ?? key;
    }
  })
}));

const LONG_TITLE =
  'A very long daily coding challenge title that gets truncated';

describe('<DailyCodingChallengeCalendarDay />', () => {
  beforeEach(() => {
    configure({ testIdAttribute: 'data-playwright-test-label' });
  });

  it('announces the date, challenge number, title, and status of an incomplete challenge', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={1}
        date='2026-12-01'
        challengeNumber={42}
        title='Vowel Balance'
        isAvailable={true}
      />
    );

    expect(screen.getByRole('link')).toHaveAccessibleName(
      'December 1, #42, Vowel Balance, Not completed'
    );
  });

  it('announces JavaScript as a completed language', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={1}
        date='2026-12-01'
        challengeNumber={42}
        title='Vowel Balance'
        isAvailable={true}
        completedLanguages={['javascript']}
      />
    );

    expect(screen.getByRole('link')).toHaveAccessibleName(
      'December 1, #42, Vowel Balance, Completed, JavaScript'
    );
  });

  it('announces Python as a completed language', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={1}
        date='2026-12-01'
        challengeNumber={42}
        title='Vowel Balance'
        isAvailable={true}
        completedLanguages={['python']}
      />
    );

    expect(screen.getByRole('link')).toHaveAccessibleName(
      'December 1, #42, Vowel Balance, Completed, Python'
    );
  });

  it('announces both completed languages', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={1}
        date='2026-12-01'
        challengeNumber={42}
        title='Vowel Balance'
        isAvailable={true}
        completedLanguages={['javascript', 'python']}
      />
    );

    expect(screen.getByRole('link')).toHaveAccessibleName(
      'December 1, #42, Vowel Balance, Completed, JavaScript, Python'
    );
  });

  it('uses the full untruncated title in the accessible name', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={5}
        date='2026-12-05'
        challengeNumber={99}
        title={LONG_TITLE}
        isAvailable={true}
      />
    );

    expect(screen.getByRole('link')).toHaveAccessibleName(
      `December 5, #99, ${LONG_TITLE}, Not completed`
    );

    // The visually truncated title stays out of the accessibility tree so it
    // is not announced twice.
    const visibleTitle = screen.getByText(`${LONG_TITLE.slice(0, 35)}...`);
    expect(visibleTitle).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps the existing announcement for unavailable days', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={30}
        date='2026-12-30'
        isAvailable={false}
      />
    );

    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleName('December 30, (Not available)');
  });

  it('skips unknown languages instead of mislabeling them as Python', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={1}
        date='2026-12-01'
        challengeNumber={42}
        title='Vowel Balance'
        isAvailable={true}
        completedLanguages={['rust']}
      />
    );

    expect(screen.getByRole('link')).toHaveAccessibleName(
      'December 1, #42, Vowel Balance, Completed'
    );
  });

  it('hides the duplicated details from the accessibility tree', () => {
    render(
      <DailyCodingChallengeCalendarDay
        dayNumber={1}
        date='2026-12-01'
        challengeNumber={42}
        title='Vowel Balance'
        isAvailable={true}
        completedLanguages={['javascript']}
      />
    );

    // The link's accessible name already carries the challenge number,
    // status, and language, so those children must not be announced again.
    const dcNumber = screen.getByText('#42');
    expect(dcNumber).toHaveAttribute('aria-hidden', 'true');

    const checkmark = screen.getByTestId('calendar-day-completed');
    expect(checkmark).toHaveAttribute('aria-hidden', 'true');

    const languages = screen.getByTestId('dc-languages');
    expect(languages).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('getCalendarDayAriaLabel', () => {
  it('joins every detail with commas', () => {
    expect(
      getCalendarDayAriaLabel({
        displayDate: 'December 1',
        challengeNumber: 42,
        title: 'Vowel Balance',
        statusLabel: 'Completed',
        languageLabels: ['JavaScript', 'Python']
      })
    ).toBe('December 1, #42, Vowel Balance, Completed, JavaScript, Python');
  });

  it('skips missing challenge numbers and languages', () => {
    expect(
      getCalendarDayAriaLabel({
        displayDate: 'December 2',
        title: 'Cat Photo',
        statusLabel: 'Not completed',
        languageLabels: []
      })
    ).toBe('December 2, Cat Photo, Not completed');
  });
});
