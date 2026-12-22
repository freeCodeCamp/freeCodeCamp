import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it, vi } from 'vitest';

import i18nTestConfig from '../../../../i18n/config-for-tests';
import translations from '../../../../i18n/locales/english/translations.json';
import XpEarned from './xp-earned';

vi.unmock('react-i18next');
vi.mock('../../../utils/xp', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../utils/xp')>()),
  useXp: () => 100,
  useXpMap: () => new Map([['lab-id', 50]])
}));

i18nTestConfig.addResourceBundle(
  'en',
  'translations',
  translations,
  true,
  true
);

type TestState = {
  isSignedIn: boolean;
  completedChallengeIds: string[];
  completedDailyCodingChallenges?: { id: string }[];
  challengeMeta: { id: string; superBlock: string };
};

function renderXpEarned(state: TestState) {
  const store = configureStore({
    reducer: (
      current: TestState = state,
      action: { type: string; payload?: TestState }
    ) => (action.type === 'set' && action.payload ? action.payload : current)
  });

  const utils = render(
    <Provider store={store}>
      <I18nextProvider i18n={i18nTestConfig}>
        <XpEarned />
      </I18nextProvider>
    </Provider>
  );
  return { ...utils, store };
}

vi.mock('../../../redux/selectors', () => ({
  isSignedInSelector: (state: TestState) => state.isSignedIn,
  completedChallengesIdsSelector: (state: TestState) =>
    state.completedChallengeIds,
  completedDailyCodingChallengesSelector: (state: TestState) =>
    state.completedDailyCodingChallenges ?? []
}));
vi.mock('../redux/selectors', () => ({
  challengeMetaSelector: (state: TestState) => state.challengeMeta
}));

const newLab: TestState = {
  isSignedIn: true,
  completedChallengeIds: [],
  challengeMeta: { id: 'lab-id', superBlock: 'python-v9' }
};

// The user starts with 100 XP, which is level 2. Level 3 starts at 150 XP.
describe('<XpEarned />', () => {
  it('shows the XP for a new challenge', () => {
    renderXpEarned(newLab);

    expect(screen.getByText('+50 XP')).toBeInTheDocument();
  });

  it('shows a level up when the challenge reaches a new level', () => {
    renderXpEarned(newLab);

    expect(
      screen.getByText("Level up! You're now level 3.")
    ).toBeInTheDocument();
  });

  it('uses the default XP for a challenge not in the map', () => {
    renderXpEarned({
      ...newLab,
      challengeMeta: { id: 'step-id', superBlock: 'python-v9' }
    });

    expect(screen.getByText('+5 XP')).toBeInTheDocument();
  });

  it('does not show a level up when the level stays the same', () => {
    renderXpEarned({
      ...newLab,
      challengeMeta: { id: 'step-id', superBlock: 'python-v9' }
    });

    expect(screen.queryByText(/Level up!/)).not.toBeInTheDocument();
  });

  it('shows nothing for an already completed challenge', () => {
    const { container } = renderXpEarned({
      ...newLab,
      completedChallengeIds: ['lab-id']
    });

    expect(container).toBeEmptyDOMElement();
  });

  it('shows nothing when signed out', () => {
    const { container } = renderXpEarned({ ...newLab, isSignedIn: false });

    expect(container).toBeEmptyDOMElement();
  });

  it('shows the daily challenge XP for a new daily coding challenge', () => {
    renderXpEarned({
      ...newLab,
      challengeMeta: { id: 'daily-id', superBlock: 'daily-coding-challenge' }
    });

    expect(screen.getByText('+15 XP')).toBeInTheDocument();
  });

  it('shows nothing for a daily coding challenge solved in another language', () => {
    const { container } = renderXpEarned({
      ...newLab,
      completedDailyCodingChallenges: [{ id: 'daily-id' }],
      challengeMeta: { id: 'daily-id', superBlock: 'daily-coding-challenge' }
    });

    expect(container).toBeEmptyDOMElement();
  });

  it('keeps showing the XP after the challenge is submitted', () => {
    const { store } = renderXpEarned(newLab);

    act(() => {
      store.dispatch({
        type: 'set',
        payload: { ...newLab, completedChallengeIds: ['lab-id'] }
      });
    });

    expect(screen.getByText('+50 XP')).toBeInTheDocument();
  });
});
