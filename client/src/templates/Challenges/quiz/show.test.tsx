import React from 'react';
import { Provider } from 'react-redux';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useStaticQuery } from 'gatsby';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import { SuperBlocks } from '@freecodecamp/shared/config/curriculum';
import introTranslations from '../../../../i18n/locales/english/intro.json';
import i18nTestConfig from '../../../../i18n/config-for-tests';
import translations from '../../../../i18n/locales/english/translations.json';
import { createStore } from '../../../redux/create-store';
import type { ChallengeMeta, ChallengeNode } from '../../../redux/prop-types';
import { curriculumData } from '../../../services/curriculum-data';
import { mockCurriculumData } from '../utils/__fixtures__/curriculum-data';
import ShowQuiz from './show';

vi.unmock('react-i18next');

i18nTestConfig.addResourceBundle('en', 'intro', introTranslations, true, true);
i18nTestConfig.addResourceBundle(
  'en',
  'translations',
  translations,
  true,
  true
);

vi.mock('../../../components/layouts/learn', () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  )
}));

vi.mock('../../../analytics');
vi.mock('../../../utils/get-words');
vi.mock('@freecodecamp/challenge-builder/build');
vi.mock('@freecodecamp/shared/utils/shuffle-array', () => ({
  shuffleArray: (arr: unknown[]) => arr
}));
vi.mock('../../../components/Progress', () => ({
  default: () => <div data-testid='progress-bar-container' />
}));
vi.mock('../utils/python-worker-handler', () => ({
  interruptCodeExecution: vi.fn()
}));
vi.mock('../hooks', () => ({
  usePageLeave: vi.fn()
}));

const t = i18nTestConfig.t.bind(i18nTestConfig);

const quizBlock = 'quiz-javascript-variables-and-data-types';
const quizTitle = 'JavaScript Variables and Data Types Quiz';

const quizQuestions = [
  {
    text: 'What is question 1?',
    answer: 'Correct answer 1',
    distractors: ['Distractor 1A', 'Distractor 1B', 'Distractor 1C']
  },
  {
    text: 'What is question 2?',
    answer: 'Correct answer 2',
    distractors: ['Distractor 2A', 'Distractor 2B', 'Distractor 2C']
  }
];

const data = {
  challengeNode: {
    challenge: {
      block: quizBlock,
      challengeType: 8,
      dashedName: quizBlock,
      description: 'Quiz description',
      fields: {
        blockHashSlug: `/learn/javascript-v9/${quizBlock}/`,
        slug: `/learn/javascript-v9/${quizBlock}/${quizBlock}`
      },
      helpCategory: 'JavaScript',
      id: 'quiz-123',
      quizzes: [
        {
          questions: quizQuestions
        }
      ],
      superBlock: SuperBlocks.JsV9,
      tests: [],
      title: quizTitle,
      translationPending: false
    }
  }
};

const pageContext: { challengeMeta: ChallengeMeta } = {
  challengeMeta: {
    block: quizBlock,
    challengeType: 8,
    id: 'quiz-123',
    disableLoopProtectPreview: false,
    disableLoopProtectTests: false,
    helpCategory: 'JavaScript',
    isFirstStep: false,
    nextChallengePath: '/',
    prevChallengePath: '/',
    saveSubmissionToDB: false,
    superBlock: SuperBlocks.JsV9,
    title: quizTitle
  }
};

function renderShowQuiz() {
  const store = createStore();

  return render(
    <Provider store={store}>
      <I18nextProvider i18n={i18nTestConfig}>
        <ShowQuiz
          data={data as unknown as { challengeNode: ChallengeNode }}
          description='Quiz description'
          pageContext={pageContext}
        />
      </I18nextProvider>
    </Provider>
  );
}

describe('<ShowQuiz />', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class ResizeObserver {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      }
    );
    vi.mocked(useStaticQuery).mockReturnValue(mockCurriculumData);
    curriculumData.initialize({
      challengeNodes: mockCurriculumData.allChallengeNode
        .nodes as unknown as ChallengeNode[],
      certificateNodes: mockCurriculumData.allCertificateNode.nodes,
      superBlockStructures: {}
    });
  });

  it('displays unanswered questions warning in a polite live region when submitted without answering all questions', async () => {
    const user = userEvent.setup();
    renderShowQuiz();

    const finishButton = screen.getByRole('button', {
      name: t('buttons.finish-quiz')
    });
    await user.click(finishButton);

    const warning = screen.getByText(
      t('learn.quiz.unanswered-questions', {
        unansweredQuestions: '1, 2'
      })
    );
    expect(warning).toBeInTheDocument();
    expect(warning).toHaveAttribute('aria-live', 'polite');
    expect(warning).toHaveAttribute('aria-atomic', 'true');
    expect(
      screen.queryByRole('dialog', {
        name: t('learn.quiz.finish-modal-header')
      })
    ).not.toBeInTheDocument();
  });

  it('does not focus score or submit when the finish quiz dialog is cancelled', async () => {
    const user = userEvent.setup();
    renderShowQuiz();

    const radioGroups = screen.getAllByRole('radiogroup');
    fireEvent.click(
      within(radioGroups[0]).getByRole('radio', { name: /Correct answer 1/ })
    );
    fireEvent.click(
      within(radioGroups[1]).getByRole('radio', { name: /Distractor 2A/ })
    );

    const finishButton = screen.getByRole('button', {
      name: t('buttons.finish-quiz')
    });
    await user.click(finishButton);

    await screen.findByRole('dialog', {
      name: t('learn.quiz.finish-modal-header')
    });

    await user.click(
      screen.getByRole('button', { name: t('learn.quiz.finish-modal-no') })
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: t('learn.quiz.finish-modal-header')
        })
      ).not.toBeInTheDocument();
    });

    expect(finishButton).not.toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.queryByText(
        t('learn.quiz.have-n-correct-questions', {
          correctAnswerCount: 1,
          total: 2
        })
      )
    ).not.toBeInTheDocument();
  });

  it('focuses score message without duplicate live announcement when quiz is failed', async () => {
    const user = userEvent.setup();
    renderShowQuiz();

    const radioGroups = screen.getAllByRole('radiogroup');
    expect(radioGroups).toHaveLength(2);

    // Answer question 1 correctly
    const correctAnswer1 = within(radioGroups[0]).getByRole('radio', {
      name: /Correct answer 1/
    });
    fireEvent.click(correctAnswer1);

    // Answer question 2 incorrectly
    const wrongAnswer2 = within(radioGroups[1]).getByRole('radio', {
      name: /Distractor 2A/
    });
    fireEvent.click(wrongAnswer2);

    // Click finish quiz button
    const finishButton = screen.getByRole('button', {
      name: t('buttons.finish-quiz')
    });
    await user.click(finishButton);

    // Confirmation dialog opens
    expect(
      await screen.findByRole('dialog', {
        name: t('learn.quiz.finish-modal-header')
      })
    ).toBeInTheDocument();

    // Confirm finishing the quiz
    const confirmButton = screen.getByRole('button', {
      name: t('learn.quiz.finish-modal-yes')
    });
    await user.click(confirmButton);

    // Wait for the confirmation dialog to close
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: t('learn.quiz.finish-modal-header')
        })
      ).not.toBeInTheDocument();
    });

    // Score element should have received focus, display the failed score,
    // and turn off aria-live to prevent duplicate announcements
    const scoreText = t('learn.quiz.have-n-correct-questions', {
      correctAnswerCount: 1,
      total: 2
    });
    const scoreElement = screen.getByText(scoreText);
    expect(scoreElement).toBeInTheDocument();
    expect(scoreElement).toHaveFocus();
    expect(scoreElement).toHaveAttribute('aria-live', 'off');

    // Finish button should now be disabled
    expect(finishButton).toHaveAttribute('aria-disabled', 'true');

    // No completion modal should be open
    expect(screen.queryByTestId('quiz-score')).not.toBeInTheDocument();
  });

  it('includes score in completion modal and keeps score on page when quiz is passed', async () => {
    const user = userEvent.setup();
    renderShowQuiz();

    const radioGroups = screen.getAllByRole('radiogroup');
    expect(radioGroups).toHaveLength(2);

    // Answer both questions correctly (100% >= 90% passing)
    const correctAnswer1 = within(radioGroups[0]).getByRole('radio', {
      name: /Correct answer 1/
    });
    fireEvent.click(correctAnswer1);

    const correctAnswer2 = within(radioGroups[1]).getByRole('radio', {
      name: /Correct answer 2/
    });
    fireEvent.click(correctAnswer2);

    // Click finish quiz button
    const finishButton = screen.getByRole('button', {
      name: t('buttons.finish-quiz')
    });
    await user.click(finishButton);

    await screen.findByRole('dialog', {
      name: t('learn.quiz.finish-modal-header')
    });

    // Confirm finishing the quiz
    const confirmButton = screen.getByRole('button', {
      name: t('learn.quiz.finish-modal-yes')
    });
    await user.click(confirmButton);

    const scoreText = t('learn.quiz.have-n-correct-questions', {
      correctAnswerCount: 2,
      total: 2
    });

    // Completion modal should open, receive focus, and include the score in its accessible name
    const completionDialog = await screen.findByRole('dialog');
    expect(completionDialog).toHaveAccessibleName(
      expect.stringContaining(scoreText)
    );
    const closeButton = within(completionDialog).getByRole('button', {
      name: 'Close'
    });
    await waitFor(() => {
      expect(closeButton).toHaveFocus();
    });

    const modalScore = await screen.findByTestId('quiz-score');
    expect(modalScore).toBeVisible();
    expect(within(completionDialog).getByText(scoreText)).toBe(modalScore);

    // Close completion modal
    await user.click(closeButton);

    // Completion modal closes
    await waitFor(() => {
      expect(screen.queryByTestId('quiz-score')).not.toBeInTheDocument();
    });

    // Score remains visible on page for review without duplicate live announcement
    const pageScore = screen.getByText(scoreText);
    expect(pageScore).toBeInTheDocument();
    expect(pageScore).toHaveAttribute('aria-live', 'off');

    // "Submit and go" button is rendered and enabled, and re-opening modal retains score
    const submitAndGoButton = screen.getByRole('button', {
      name: t('buttons.submit-and-go')
    });
    expect(submitAndGoButton).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: t('buttons.finish-quiz') })
    ).not.toBeInTheDocument();

    await user.click(submitAndGoButton);
    expect(await screen.findByTestId('quiz-score')).toHaveTextContent(
      scoreText
    );
  });
});
