import { Link } from 'gatsby';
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

// Gatsby's Link adds the locale's path prefix (e.g. /espanol), plain anchors do
// not.
const getGatsbyLinkPaths = () =>
  vi.mocked(Link).mock.calls.map(([props]) => props.to);

function renderArchive() {
  const store = createStore({
    [MainApp]: {
      ...initialState,
      user: {
        ...initialState.user,
        sessionUser: {
          completedDailyCodingChallenges: [
            {
              id: 'completed-challenge-id',
              languages: ['javascript']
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
    vi.mocked(Link).mockClear();
  });

  afterEach(() => {
    configure({ testIdAttribute: 'data-testid' });
    vi.restoreAllMocks();
  });

  it('renders the calendar from the daily coding challenge API', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: vi.fn().mockResolvedValue([
        {
          id: 'completed-challenge-id',
          date: todayMidnight,
          challengeNumber: 1,
          title: 'Today challenge'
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
    // Today's calendar day links to the same path, hence two links.
    expect(
      getGatsbyLinkPaths().filter(
        path =>
          path === `/learn/daily-coding-challenge/${toMonthDay(todayUsCentral)}`
      )
    ).toHaveLength(2);

    await waitFor(() => {
      expect(screen.getAllByTestId('calendar-day')).toHaveLength(daysInMonth);
    });
    expect(screen.getAllByTestId('calendar-day-completed')).toHaveLength(1);
    expect(screen.getAllByTestId('calendar-day-not-completed')).toHaveLength(1);
  });

  it('renders the not found page when the API response is invalid', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: vi.fn().mockResolvedValue({ invalid: 'data structure' })
    } as unknown as Response);

    renderArchive();

    expect(
      await screen.findByRole('heading', {
        name: 'daily-coding-challenges.not-found'
      })
    ).toBeInTheDocument();
  });

  it('uses locale-aware links on the not found page', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: vi.fn().mockResolvedValue([])
    } as unknown as Response);

    renderArchive();

    expect(
      await screen.findByRole('link', { name: 'buttons.go-to-dcc-today' })
    ).toBeInTheDocument();
    expect(getGatsbyLinkPaths()).toEqual(
      expect.arrayContaining([
        `/learn/daily-coding-challenge/${toMonthDay(todayUsCentral)}`,
        '/learn/daily-coding-challenge/archive'
      ])
    );
  });

  it('renders the not found page when there are no challenges', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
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
