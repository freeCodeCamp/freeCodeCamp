import React from 'react';
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { createStore } from '../../../redux/create-store';
import { initialState } from '../../../redux';
import { ns as MainApp } from '../../../redux/action-types';
import {
  configure,
  render,
  screen,
  waitFor
} from '../../../../utils/test-utils';
import {
  formatDate,
  getTodayUsCentral,
  toMonthDay
} from '../../../components/daily-coding-challenge/helpers';
import Archive from './archive';

vi.mock('../../../components/Map', () => ({
  default: () => <div>curriculum map</div>
}));
vi.mock('../../../utils/get-words', () => ({
  randomQuote: () => ({ quote: 'Test quote', author: 'Test author' })
}));

vi.useFakeTimers({ toFake: ['Date'] });
vi.setSystemTime(new Date('2026-09-15T12:00:00.000Z'));

const todayUsCentral = getTodayUsCentral();
const [year, month, day] = todayUsCentral.split('-').map(Number);
const todayMidnight = `${todayUsCentral}T00:00:00.000Z`;
const previousDate = formatDate({ year, month, day: day - 1 });
const daysInMonth = new Date(year, month, 0).getDate();

afterAll(() => {
  vi.useRealTimers();
});

function renderArchive() {
  const store = createStore({
    [MainApp]: {
      ...initialState,
      user: {
        ...initialState.user,
        sessionUser: {
          completedDailyCodingChallenges: [
            { id: 'javascript-challenge-id', languages: ['javascript'] },
            { id: 'python-challenge-id', languages: ['python'] },
            {
              id: 'both-languages-challenge-id',
              languages: ['javascript', 'python']
            }
          ]
        }
      }
    }
  });

  return render(<Archive />, store);
}

describe('<DailyCodingChallengeArchive />', () => {
  beforeEach(() => {
    configure({ testIdAttribute: 'data-playwright-test-label' });
  });

  afterEach(() => {
    configure({ testIdAttribute: 'data-testid' });
    vi.restoreAllMocks();
  });

  it('renders the calendar from the daily coding challenge API', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue([
        {
          id: 'javascript-challenge-id',
          date: todayMidnight,
          challengeNumber: 1,
          title: 'Today challenge'
        },
        {
          id: 'python-challenge-id',
          date: `${formatDate({ year, month, day: day - 2 })}T00:00:00.000Z`,
          challengeNumber: 3,
          title: 'Python challenge'
        },
        {
          id: 'both-languages-challenge-id',
          date: `${formatDate({ year, month, day: day - 3 })}T00:00:00.000Z`,
          challengeNumber: 4,
          title: 'Both languages challenge'
        },
        {
          id: 'not-completed-challenge-id',
          date: `${previousDate}T00:00:00.000Z`,
          challengeNumber: 2,
          title: 'Previous challenge'
        }
      ])
    } as unknown as Response);

    renderArchive();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'daily-coding-challenges.title'
      })
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'aria.previous-month' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'aria.next-month' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'buttons.go-to-dcc-today' })
    ).toHaveAttribute(
      'href',
      `/learn/daily-coding-challenge/${toMonthDay(todayUsCentral)}`
    );

    await waitFor(() => {
      expect(screen.getAllByTestId('calendar-day')).toHaveLength(daysInMonth);
    });
    expect(screen.getAllByTestId('calendar-day-completed')).toHaveLength(3);
    expect(screen.getAllByTestId('calendar-day-not-completed')).toHaveLength(1);

    expect(
      screen.getByRole('link', {
        name: /#1, Today challenge, learn\.completed, JavaScript/i
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: /#2, Previous challenge, learn\.not-completed/i
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: /#3, Python challenge, learn\.completed, Python/i
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: /#4, Both languages challenge, learn\.completed, JavaScript, Python/i
      })
    ).toBeInTheDocument();
  });

  it('handles non-OK API responses without parsing the response body', async () => {
    const json = vi.fn();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      json
    } as unknown as Response);

    renderArchive();

    expect(
      await screen.findByRole('heading', {
        name: 'daily-coding-challenges.not-found'
      })
    ).toBeInTheDocument();
    expect(json).not.toHaveBeenCalled();
  });

  it('renders the not found page when the API response is invalid', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ invalid: 'data structure' })
    } as unknown as Response);

    renderArchive();

    expect(
      await screen.findByRole('heading', {
        name: 'daily-coding-challenges.not-found'
      })
    ).toBeInTheDocument();
  });

  it('renders the not found page when there are no challenges', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue([])
    } as unknown as Response);

    renderArchive();

    expect(
      await screen.findByRole('heading', {
        name: 'daily-coding-challenges.not-found'
      })
    ).toBeInTheDocument();
  });
});
