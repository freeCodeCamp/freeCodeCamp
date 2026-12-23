
import React from 'react';
import type {
  AnchorHTMLAttributes,
  ReactNode
} from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import CalendarDay from './calendar-day';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        completed: 'Completed',
        'not-completed': 'Not completed',
        'aria.not-available': 'Not available'
      };

      return translations[key] ?? key;
    }
  })
}));

vi.mock('../helpers', () => ({
  Link: ({
    to,
    children,
    ...props
  }: {
    to: string;
    children: ReactNode;
  } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={to} {...props}>
      {children}
    </a>
  )
}));

describe('<CalendarDay />', () => {
  it('announces the date, challenge number and full challenge title', () => {
    render(
      <CalendarDay
        dayNumber={15}
        date='2026-07-15'
        challengeNumber={25}
        title='Find the Maximum Number in an Array'
        isAvailable={true}
      />
    );

    const link = screen.getByRole('link');

    expect(link).toHaveAccessibleName(
      /#25.*July 15.*Find the Maximum Number in an Array.*Not completed/i
    );
  });

  it('announces when a challenge is not completed', () => {
    render(
      <CalendarDay
        dayNumber={15}
        date='2026-07-15'
        challengeNumber={25}
        title='Test challenge'
        isAvailable={true}
        completedLanguages={[]}
      />
    );

    expect(screen.getByRole('link')).toHaveAccessibleName(
      /Not completed/i
    );
  });

  it('announces JavaScript completion', () => {
    render(
      <CalendarDay
        dayNumber={15}
        date='2026-07-15'
        challengeNumber={25}
        title='Test challenge'
        isAvailable={true}
        completedLanguages={['javascript']}
      />
    );

    expect(screen.getByRole('link')).toHaveAccessibleName(
      /Completed.*JavaScript/i
    );
  });

  it('announces Python completion', () => {
    render(
      <CalendarDay
        dayNumber={15}
        date='2026-07-15'
        challengeNumber={25}
        title='Test challenge'
        isAvailable={true}
        completedLanguages={['python']}
      />
    );

    expect(screen.getByRole('link')).toHaveAccessibleName(
      /Completed.*Python/i
    );
  });

  it('announces completion in both JavaScript and Python', () => {
    render(
      <CalendarDay
        dayNumber={15}
        date='2026-07-15'
        challengeNumber={25}
        title='Test challenge'
        isAvailable={true}
        completedLanguages={['javascript', 'python']}
      />
    );

    expect(screen.getByRole('link')).toHaveAccessibleName(
      /Completed.*JavaScript.*Python/i
    );
  });

  it('renders unavailable days as disabled buttons', () => {
    render(
      <CalendarDay
        dayNumber={15}
        date='2026-07-15'
        isAvailable={false}
      />
    );

    expect(
      screen.getByRole('button', {
        name: /July 15.*Not available/i
      })
    ).toBeDisabled();
  });
});
