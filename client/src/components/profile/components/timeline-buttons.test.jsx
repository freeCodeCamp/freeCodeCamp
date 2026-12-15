import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, it, expect, vi } from 'vitest';

import { createStore } from '../../../redux/create-store';
import completedChallenges from './__fixtures__/completed-challenges.json';
import Timeline from './time-line';

Date.prototype.toLocaleString = vi.fn(() => 'Dec 29, 2022');
Date.prototype.toISOString = vi.fn(() => '2016-09-28T20:31:56.730Z');

vi.mock('../../../analytics');

vi.mock('../../../utils/get-words');

vi.mock('gatsby', async () => {
  const edges = require('./__fixtures__/edges.json');
  const React = require('react');
  const gatsby = await vi.importActual('gatsby');
  return {
    ...gatsby,
    useStaticQuery: vi.fn().mockReturnValue({
      allChallengeNode: {
        edges: edges
      }
    }),
    graphql: vi.fn(),
    Link: vi.fn().mockImplementation(({ to, ...rest }) =>
      React.createElement('a', {
        ...rest,
        href: to,
        gatsby: 'true'
      })
    )
  };
});

describe('Timeline buttons test', () => {
  it('renders first page of timeline entries', () => {
    render(
      <Provider store={createStore()}>
        <Timeline
          completedMap={completedChallenges}
          username='CeritifedUser'
          onPress={() => {}}
        />
      </Provider>
    );

    expect(
      screen.getByRole('heading', { name: 'profile.timeline' })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(16);
    expect(
      screen.getByRole('columnheader', { name: 'settings.labels.solution' })
    ).toBeInTheDocument();
    expect(screen.getAllByText('Dec 29, 2022')).toHaveLength(15);
    expect(
      screen.getByRole('link', {
        name: 'intro:2022/responsive-web-design.blocks.learn-accessibility-by-building-a-quiz.title - Step 41'
      })
    ).toHaveAttribute(
      'href',
      '/learn/2022/responsive-web-design/learn-accessibility-by-building-a-quiz/step-41'
    );
    expect(
      screen.getByRole('navigation', { name: 'aria.timeline-pagination-nav' })
    ).toBeInTheDocument();
  });

  it('exposes the pagination buttons to assistive technology', () => {
    render(
      <Provider store={createStore()}>
        <Timeline
          completedMap={completedChallenges}
          username='CeritifedUser'
          onPress={() => {}}
        />
      </Provider>
    );

    expect(
      screen.getByRole('button', { name: 'aria.next-page' })
    ).toBeInTheDocument();
    // On the first page the "previous" button is visually hidden, so it
    // should not be announced either.
    expect(
      screen.queryByRole('button', { name: 'aria.previous-page' })
    ).not.toBeInTheDocument();
  });
});
