import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  fetchAllDailyChallenges,
  getDaysInMonth,
  getMonthInfo,
  type DailyChallengeMap
} from './calendar';
import { buildCalendarDayLabel } from './helpers';

vi.mock('../../utils/get-words', () => ({
  randomQuote: () => ({ quote: 'Test quote', author: 'Test author' })
}));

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

describe('buildCalendarDayLabel', () => {
  const baseProps = {
    date: '2026-12-01',
    challengeNumber: 42,
    title: 'A Very Long Challenge Title That Gets Truncated Visually',
    completedLabel: 'Completed',
    notCompletedLabel: 'Not completed'
  };

  it('includes the date, number, full title and status for incomplete challenges', () => {
    expect(
      buildCalendarDayLabel({ ...baseProps, completedLanguages: [] })
    ).toBe(
      'December 1, #42, A Very Long Challenge Title That Gets Truncated Visually, Not completed'
    );
  });

  it('includes JavaScript for challenges completed in JavaScript', () => {
    expect(
      buildCalendarDayLabel({
        ...baseProps,
        completedLanguages: ['javascript']
      })
    ).toBe(
      'December 1, #42, A Very Long Challenge Title That Gets Truncated Visually, Completed, JavaScript'
    );
  });

  it('includes Python for challenges completed in Python', () => {
    expect(
      buildCalendarDayLabel({ ...baseProps, completedLanguages: ['python'] })
    ).toBe(
      'December 1, #42, A Very Long Challenge Title That Gets Truncated Visually, Completed, Python'
    );
  });

  it('includes both languages for challenges completed in both', () => {
    expect(
      buildCalendarDayLabel({
        ...baseProps,
        completedLanguages: ['python', 'javascript']
      })
    ).toBe(
      'December 1, #42, A Very Long Challenge Title That Gets Truncated Visually, Completed, JavaScript, Python'
    );
  });
});

describe('fetchAllDailyChallenges', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the parsed challenges for an ok response', async () => {
    const challenges = [
      { id: '1', date: '2026-12-01', challengeNumber: 42, title: 'Title' }
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue(challenges)
      })
    );

    await expect(
      fetchAllDailyChallenges('https://api.example.com')
    ).resolves.toEqual(challenges);
    expect(fetch).toHaveBeenCalledWith(
      'https://api.example.com/daily-coding-challenge/all'
    );
  });

  it('throws for a non ok response without parsing the body', async () => {
    const json = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json }));

    await expect(
      fetchAllDailyChallenges('https://api.example.com')
    ).rejects.toThrow('Failed to fetch daily coding challenges');
    expect(json).not.toHaveBeenCalled();
  });
});
