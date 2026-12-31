import React, { type ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore as createStore } from 'redux';
import { afterEach, describe, expect, it, vi } from 'vitest';

import DailyCodingChallengeCalendar, {
  getDaysInMonth,
  getMonthInfo,
  type DailyChallengeMap
} from './calendar';
import { getTodayUsCentral } from './helpers';

vi.mock('../../utils/get-words', () => ({
  randomQuote: () => ({ quote: 'Test quote', author: 'Test author' })
}));

vi.mock('../../redux/selectors', () => ({
  completedDailyCodingChallengesSelector: () => [],
  isSignedInSelector: () => true
}));

vi.mock('../helpers', async () => {
  const actual =
    await vi.importActual<typeof import('../helpers')>('../helpers');
  return {
    ...actual,
    Loader: () => <div data-testid='calendar-loader' />
  };
});

afterEach(() => {
  vi.restoreAllMocks();
});

function buildMap(
  entries: Record<string, Partial<DailyChallengeMap>>
): Map<string, DailyChallengeMap> {
  const map = new Map<string, DailyChallengeMap>();
  for (const [monthDay, entry] of Object.entries(entries)) {
    map.set(monthDay, {
      id: monthDay,
      date: entry.date ?? '',
      challengeNumber: entry.challengeNumber ?? 1,
      title: entry.title ?? '',
      completedLanguages: entry.completedLanguages ?? []
    });
  }
  return map;
}

function isAvailable(days: JSX.Element[], day: number): boolean {
  const element = days[day - 1] as ReactElement<{ isAvailable: boolean }>;
  return element.props.isAvailable;
}

describe('getDaysInMonth', () => {
  it('caps February at 28 days in a real leap year', () => {
    expect(getDaysInMonth(2028, 1)).toBe(28);
  });

  it('is still 28 days in a real non-leap year', () => {
    expect(getDaysInMonth(2026, 1)).toBe(28);
  });

  it('is unaffected for other months', () => {
    expect(getDaysInMonth(2026, 6)).toBe(31);
    expect(getDaysInMonth(2026, 3)).toBe(30);
  });
});

describe('getMonthInfo', () => {
  it('never generates a 29th day for February', () => {
    const { days } = getMonthInfo(2028, 1, buildMap({}));
    expect(days).toHaveLength(28);
  });

  it('marks a day unavailable when no challenge exists for it', () => {
    const { days } = getMonthInfo(2026, 6, buildMap({}));
    expect(isAvailable(days, 15)).toBe(false);
  });

  it('marks a day available when a challenge exists and no gating applies', () => {
    const map = buildMap({ '07-15': { date: '2026-07-15' } });
    const { days } = getMonthInfo(2026, 6, map);
    expect(isAvailable(days, 15)).toBe(true);
  });

  it('hideDaysAfter hides days past the given day, regardless of data', () => {
    const map = buildMap({
      '07-05': { date: '2026-07-05' },
      '07-10': { date: '2026-07-10' }
    });
    const { days } = getMonthInfo(2026, 6, map, 5);
    expect(isAvailable(days, 5)).toBe(true);
    expect(isAvailable(days, 10)).toBe(false);
  });

  it('hideDaysThrough hides days up to and including the given day', () => {
    const map = buildMap({
      '07-05': { date: '2026-07-05' },
      '07-10': { date: '2026-07-10' }
    });
    const { days } = getMonthInfo(2026, 6, map, undefined, 5);
    expect(isAvailable(days, 5)).toBe(false);
    expect(isAvailable(days, 10)).toBe(true);
  });
});

describe('<DailyCodingChallengeCalendar />', () => {
  const createMockStore = () => createStore(() => ({}));

  it('shows the error fallback and clears loading without parsing JSON on non-OK responses', async () => {
    const jsonSpy = vi.fn();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 500,
      json: jsonSpy
    } as unknown as Response);
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    render(
      <Provider store={createMockStore()}>
        <DailyCodingChallengeCalendar />
      </Provider>
    );

    expect(
      await screen.findByText('daily-coding-challenges.not-found')
    ).toBeInTheDocument();
    expect(screen.queryByTestId('calendar-loader')).not.toBeInTheDocument();
    expect(jsonSpy).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  it('renders available calendar days and clears loading on OK responses', async () => {
    const today = getTodayUsCentral();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue([
        {
          id: 'challenge-1',
          date: `${today}T00:00:00.000Z`,
          challengeNumber: 1,
          title: 'Sample Daily Challenge'
        }
      ])
    } as unknown as Response);

    render(
      <Provider store={createMockStore()}>
        <DailyCodingChallengeCalendar />
      </Provider>
    );

    expect(
      await screen.findByRole('link', { name: /Sample Daily Challenge/i })
    ).toBeInTheDocument();
    expect(screen.queryByTestId('calendar-loader')).not.toBeInTheDocument();
  });
});
