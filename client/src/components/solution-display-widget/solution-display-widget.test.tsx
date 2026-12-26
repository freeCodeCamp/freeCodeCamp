import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { challengeTypes } from '@freecodecamp/shared/config/challenge-types';
import { describe, expect, it, vi } from 'vitest';

import type { CompletedChallenge } from '../../redux/prop-types';
import { SolutionDisplayWidget } from '.';

const projectTitle = 'Palindrome Checker';

const passedExamChallenge: CompletedChallenge = {
  id: '647e22d18acb466c97ccbef8',
  challengeType: challengeTypes.exam,
  completedDate: 1693180800000,
  challengeFiles: null,
  examResults: {
    numberOfCorrectAnswers: 70,
    numberOfQuestionsInExam: 80,
    percentCorrect: 87.5,
    passingPercent: 70,
    passed: true,
    examTimeInSeconds: 3600
  }
};

function renderWidget({
  completedChallenge,
  displayContext = 'certification',
  showUserCode = vi.fn(),
  showExamResults = vi.fn()
}: {
  completedChallenge: CompletedChallenge;
  displayContext?: 'timeline' | 'settings' | 'certification';
  showUserCode?: () => void;
  showExamResults?: () => void;
}) {
  return render(
    <SolutionDisplayWidget
      completedChallenge={completedChallenge}
      projectTitle={projectTitle}
      displayContext={displayContext}
      showUserCode={showUserCode}
      showExamResults={showExamResults}
    />
  );
}

describe('<SolutionDisplayWidget />', () => {
  it('shows the user code on click when the solution is stored as code', async () => {
    const user = userEvent.setup();
    const showUserCode = vi.fn();
    renderWidget({
      completedChallenge: {
        id: 'palindrome-checker',
        completedDate: 1655158158000,
        solution: 'function palindrome(str) { return true; }',
        challengeFiles: null
      },
      showUserCode
    });

    await user.click(
      screen.getByRole('button', {
        name: 'buttons.view settings.labels.solution-for'
      })
    );

    expect(showUserCode).toHaveBeenCalledTimes(1);
  });

  it('renders an external link when the solution is a project URL', () => {
    renderWidget({
      completedChallenge: {
        id: 'random-quote-machine',
        completedDate: 1655158158000,
        solution: 'https://codepen.io/camper/pen/abcdef',
        challengeFiles: null
      }
    });

    const link = screen.getByRole('link', {
      name: 'buttons.view settings.labels.solution-for (aria.opens-new-window)'
    });
    expect(link).toHaveAttribute(
      'href',
      'https://codepen.io/camper/pen/abcdef'
    );
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('renders a dropdown with solution and source links when a GitHub link is also stored', async () => {
    const user = userEvent.setup();
    renderWidget({
      completedChallenge: {
        id: 'metric-imperial-converter',
        completedDate: 1655158158000,
        solution: 'https://metric-imperial-converter.camper.repl.co',
        githubLink: 'https://github.com/camper/metric-imperial-converter',
        challengeFiles: null
      }
    });

    await user.click(
      screen.getByRole('button', {
        name: 'buttons.view settings.labels.solution-for'
      })
    );

    const solutionLink = screen.getByRole('menuitem', {
      name: 'certification.project.solution (aria.opens-new-window)'
    });
    expect(solutionLink).toHaveAttribute(
      'href',
      'https://metric-imperial-converter.camper.repl.co'
    );
    expect(solutionLink).toHaveAttribute('target', '_blank');

    const sourceLink = screen.getByRole('menuitem', {
      name: 'certification.project.source (aria.opens-new-window)'
    });
    expect(sourceLink).toHaveAttribute(
      'href',
      'https://github.com/camper/metric-imperial-converter'
    );
    expect(sourceLink).toHaveAttribute('target', '_blank');
  });

  it('shows exam results button in settings context', async () => {
    const user = userEvent.setup();
    const showExamResults = vi.fn();
    renderWidget({
      completedChallenge: passedExamChallenge,
      displayContext: 'settings',
      showExamResults
    });

    await user.click(
      screen.getByRole('button', {
        name: 'buttons.view settings.labels.results-for'
      })
    );

    expect(showExamResults).toHaveBeenCalledTimes(1);
  });

  it('hides exam results on the public timeline', () => {
    const { container } = renderWidget({
      completedChallenge: passedExamChallenge,
      displayContext: 'timeline'
    });

    expect(
      screen.queryByRole('button', {
        name: 'buttons.view settings.labels.results-for'
      })
    ).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });

  it('hides exam results on the public certification page', () => {
    renderWidget({
      completedChallenge: passedExamChallenge,
      displayContext: 'certification'
    });

    expect(
      screen.queryByRole('button', {
        name: 'buttons.view settings.labels.results-for'
      })
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('certification.project.no-solution-to-display')
    ).toBeInTheDocument();
  });
});
