import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';

import CalendarDay from './calendar-day';

const longTitle = 'A challenge title that is definitely longer than the limit';

const renderDay = (
  props: Partial<React.ComponentProps<typeof CalendarDay>> = {}
) =>
  render(
    <CalendarDay
      date='2026-09-15'
      dayNumber={15}
      challengeNumber={42}
      title='Vowel Balance'
      isAvailable={true}
      {...props}
    />
  );

// The translation mock returns the key, e.g. 'learn.completed'.
describe('<DailyCodingChallengeCalendarDay />', () => {
  it('names the date, number, title and incomplete state', () => {
    renderDay();

    expect(screen.getByRole('link')).toHaveAccessibleName(
      'September 15, #42, Vowel Balance, learn.not-completed'
    );
  });

  it('names the completed state and language', () => {
    renderDay({ completedLanguages: ['python'] });

    expect(screen.getByRole('link')).toHaveAccessibleName(
      'September 15, #42, Vowel Balance, learn.completed, Python'
    );
  });

  it('names every completed language', () => {
    renderDay({ completedLanguages: ['javascript', 'python'] });

    expect(screen.getByRole('link')).toHaveAccessibleName(
      'September 15, #42, Vowel Balance, learn.completed, JavaScript, Python'
    );
  });

  it('announces a long title once and in full', () => {
    renderDay({ title: longTitle });

    expect(screen.getByRole('link')).toHaveAccessibleName(
      `September 15, #42, ${longTitle}, learn.not-completed`
    );
  });

  it('leaves no empty parts when the title and number are missing', () => {
    renderDay({ title: '', challengeNumber: undefined });

    expect(screen.getByRole('link')).toHaveAccessibleName(
      'September 15, learn.not-completed'
    );
  });

  it('does not expose challenge details for an unavailable day', () => {
    renderDay({ isAvailable: false });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('button')).toBeDisabled();
    expect(screen.getByRole('button')).toHaveAccessibleName(
      'September 15, (aria.not-available)'
    );
  });
});
