// Package Utilities
import { graphql } from 'gatsby';
import React, { useEffect, useRef, useState } from 'react';
import Helmet from 'react-helmet';
import { ObserveKeys } from 'react-hotkeys';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import type { Dispatch } from 'redux';
import { createSelector } from 'reselect';
import { Container, Col, Row, Button, Spacer } from '@freecodecamp/ui';

import { ChallengeLang } from '@freecodecamp/shared/config/curriculum';

// Local Utilities
import ShortcutsModal from '../components/shortcuts-modal';
import MobileAppModal from '../components/mobile-app-modal';
import LearnLayout from '../../../components/layouts/learn';
import { ChallengeNode, ChallengeMeta, Test } from '../../../redux/prop-types';
import Hotkeys from '../components/hotkeys';
import ChallengeTitle from '../components/challenge-title';
import ChallegeExplanation from '../components/challenge-explanation';
import CompletionModal from '../components/completion-modal';
import HelpModal from '../components/help-modal';
import FillInTheBlanks from '../components/fill-in-the-blanks';
import ChallengeTranscript from '../components/challenge-transcript';
import PrismFormatted from '../components/prism-formatted';
import { getChallengeContentLangProps } from '../../../utils/challenge-content-lang';
import {
  challengeMounted,
  updateChallengeMeta,
  openModal,
  updateSolutionFormValues,
  initTests
} from '../redux/actions';
import Scene from '../components/scene/scene';
import { SceneSubject } from '../components/scene/scene-subject';
import { getChallengePaths } from '../utils/challenge-paths';
import { isChallengeCompletedSelector } from '../redux/selectors';
import { replaceAppleQuotes } from '../../../utils/replace-apple-quotes';
import { parseHanziPinyinPairs } from './parse-blanks';
import { getBlockNameTitle } from '../utils';

import './show.css';

// Redux Setup
const mapStateToProps = createSelector(
  isChallengeCompletedSelector,
  (isChallengeCompleted: boolean) => ({
    isChallengeCompleted
  })
);
const mapDispatchToProps = (dispatch: Dispatch) =>
  bindActionCreators(
    {
      initTests,
      updateChallengeMeta,
      challengeMounted,
      updateSolutionFormValues,
      openCompletionModal: () => openModal('completion'),
      openHelpModal: () => openModal('help')
    },
    dispatch
  );

// Types
interface ShowFillInTheBlankProps {
  challengeMounted: (arg0: string) => void;
  data: { challengeNode: ChallengeNode };
  isChallengeCompleted: boolean;
  initTests: (xs: Test[]) => void;
  openCompletionModal: () => void;
  openHelpModal: () => void;
  pageContext: {
    challengeMeta: ChallengeMeta;
  };
  t: TFunction;
  updateChallengeMeta: (arg0: ChallengeMeta) => void;
  updateSolutionFormValues: () => void;
}

const ShowFillInTheBlank = ({
  data: {
    challengeNode: {
      challenge: {
        title,
        description,
        instructions,
        explanation,
        transcript,
        superBlock,
        block,
        translationPending,
        challengeType,
        fillInTheBlank,
        inputType,
        helpCategory,
        scene,
        tests,
        lang
      }
    }
  },
  challengeMounted,
  openHelpModal,
  updateChallengeMeta,
  openCompletionModal,
  pageContext: { challengeMeta },
  isChallengeCompleted
}: ShowFillInTheBlankProps) => {
  const { t } = useTranslation();
  const emptyArray = fillInTheBlank.blanks.map(() => null);
  const [showWrong, setShowWrong] = useState(false);
  const [userAnswers, setUserAnswers] = useState<(null | string)[]>(emptyArray);
  const [answersCorrect, setAnswersCorrect] =
    useState<(null | boolean)[]>(emptyArray);
  const [allBlanksFilled, setAllBlanksFilled] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);

  const container = useRef<HTMLElement | null>(null);

  useEffect(() => {
    initTests(tests);
    const challengePaths = getChallengePaths({
      currentCurriculumPaths: challengeMeta
    });
    updateChallengeMeta({
      ...challengeMeta,
      title,
      challengeType,
      helpCategory,
      description,
      ...challengePaths
    });
    challengeMounted(challengeMeta.id);
    // hack to ensure the container is focused after the component mounts
    // and Gatsby doesn't interfere with the focus.
    requestAnimationFrame(() => container.current?.focus());
    // This effect should be run once on mount
    // oxlint-disable-next-line react/exhaustive-deps
  }, []);

  const handleSubmitNonChinese = () => {
    const blankAnswers = fillInTheBlank.blanks.map(b => b.answer);

    const newAnswersCorrect = userAnswers.map((userAnswer, i) => {
      if (!userAnswer) return false;

      const answer = blankAnswers[i];
      const normalizedUserAnswer = replaceAppleQuotes(
        userAnswer.trim()
      ).toLowerCase();

      return normalizedUserAnswer === answer.toLowerCase();
    });

    setAnswersCorrect(newAnswersCorrect);
    const hasWrongAnswer = newAnswersCorrect.some(a => a === false);
    if (!hasWrongAnswer) {
      setShowFeedback(false);
      setFeedback(null);
      openCompletionModal();
    } else {
      const firstWrongIndex = newAnswersCorrect.findIndex(a => a === false);
      const feedback =
        firstWrongIndex >= 0
          ? fillInTheBlank.blanks[firstWrongIndex].feedback
          : null;

      setFeedback(feedback);
      setShowWrong(true);
      setShowFeedback(true);
    }
  };

  const handleSubmitChinese = () => {
    const blankAnswers = fillInTheBlank.blanks.map(b => b.answer);

    const newAnswersCorrect = userAnswers.map((userAnswer, i) => {
      if (!userAnswer) return false;

      const answer = blankAnswers[i];
      const normalizedUserAnswer = userAnswer.trim().toLowerCase();

      if (inputType === 'pinyin-to-hanzi') {
        const pairs = parseHanziPinyinPairs(answer);
        if (pairs.length === 1) {
          const hanziPinyin = pairs[0];
          const { hanzi } = hanziPinyin;
          return (
            normalizedUserAnswer.replace(/\s+/g, '') ===
            hanzi.replace(/\s+/g, '')
          );
        }
      } else if (inputType === 'pinyin-tone') {
        // Ignore spaces to allow both syllable formats:
        // spaced (e.g., 'nǐ hǎo') and unspaced (e.g., 'nǐhǎo').
        return (
          normalizedUserAnswer.replace(/\s+/g, '') ===
          answer.toLowerCase().replace(/\s+/g, '')
        );
      }

      return normalizedUserAnswer === answer.toLowerCase();
    });

    setAnswersCorrect(newAnswersCorrect);
    const hasWrongAnswer = newAnswersCorrect.some(a => a === false);
    if (!hasWrongAnswer) {
      setShowFeedback(false);
      setFeedback(null);
      openCompletionModal();
    } else {
      const firstWrongIndex = newAnswersCorrect.findIndex(a => a === false);
      const feedback =
        firstWrongIndex >= 0
          ? fillInTheBlank.blanks[firstWrongIndex].feedback
          : null;

      setFeedback(feedback);
      setShowWrong(true);
      setShowFeedback(true);
    }
  };

  const handleSubmit = () => {
    if (lang === ChallengeLang.Chinese) {
      handleSubmitChinese();
    } else {
      handleSubmitNonChinese();
    }
  };

  const handleInputChange = (inputIndex: number, value: string): void => {
    const newUserAnswers = [...userAnswers];
    newUserAnswers[inputIndex] = value;

    const newAnswersCorrect = [...answersCorrect];
    newAnswersCorrect[inputIndex] = null;

    const allBlanksFilled = newUserAnswers.every(a => a);

    setUserAnswers(newUserAnswers);
    setAnswersCorrect(newAnswersCorrect);
    setAllBlanksFilled(allBlanksFilled);
    setShowWrong(false);
  };

  const handlePlayScene = () => {
    sceneSubject.notify('play');
  };

  const blockNameTitle = getBlockNameTitle(
    t(`intro:${superBlock}.blocks.${block}.title`),
    title,
    ' - '
  );

  const sceneSubject = new SceneSubject();

  return (
    <Hotkeys
      executeChallenge={() => handleSubmit()}
      containerRef={container}
      playScene={handlePlayScene}
    >
      <LearnLayout>
        <Helmet
          title={`${blockNameTitle} | ${t('learn.learn')} | freeCodeCamp.org`}
        />
        <Container>
          <Row>
            <Spacer size='m' />
            <ChallengeTitle
              isCompleted={isChallengeCompleted}
              translationPending={translationPending}
            >
              {title}
            </ChallengeTitle>

            <Col md={8} mdOffset={2} sm={10} smOffset={1} xs={12}>
              <PrismFormatted
                text={description}
                {...getChallengeContentLangProps(superBlock)}
              />
              <Spacer size='m' />
            </Col>

            {scene && (
              <Scene
                scene={scene}
                sceneSubject={sceneSubject}
                superBlock={superBlock}
              />
            )}

            <Col md={8} mdOffset={2} sm={10} smOffset={1} xs={12}>
              {transcript && (
                <ChallengeTranscript
                  transcript={transcript}
                  isDialogue={true}
                  superBlock={superBlock}
                />
              )}

              {instructions && (
                <>
                  <PrismFormatted
                    text={instructions}
                    {...getChallengeContentLangProps(superBlock)}
                  />
                  <Spacer size='xs' />
                </>
              )}

              {/* what we want to observe is ctrl/cmd + enter, but ObserveKeys is buggy and throws an error
                if it encounters a key combination, so we have to pass in the individual keys to observe */}
              <ObserveKeys only={['ctrl', 'cmd', 'enter']}>
                <FillInTheBlanks
                  fillInTheBlank={fillInTheBlank}
                  inputType={inputType}
                  answersCorrect={answersCorrect}
                  showFeedback={showFeedback}
                  feedback={feedback}
                  showWrong={showWrong}
                  handleInputChange={handleInputChange}
                  superBlock={superBlock}
                />
              </ObserveKeys>

              {explanation ? (
                <ChallegeExplanation
                  explanation={explanation}
                  superBlock={superBlock}
                />
              ) : (
                <Spacer size='m' />
              )}

              <Button
                block={true}
                variant='primary'
                disabled={!allBlanksFilled}
                onClick={() => handleSubmit()}
              >
                {t('buttons.check-answer')}
              </Button>
              <Spacer size='xxs' />
              <Button block={true} variant='primary' onClick={openHelpModal}>
                {t('buttons.ask-for-help')}
              </Button>
              <Spacer size='l' />
            </Col>
            <CompletionModal />
            <HelpModal
              challengeTitle={title}
              challengeBlock={block}
              superBlock={superBlock}
            />
          </Row>
        </Container>
        <ShortcutsModal />
        <MobileAppModal superBlock={superBlock} />
      </LearnLayout>
    </Hotkeys>
  );
};

ShowFillInTheBlank.displayName = 'ShowFillInTheBlank';

export default connect(mapStateToProps, mapDispatchToProps)(ShowFillInTheBlank);

export const query = graphql`
  query FillInTheBlankChallenge($id: String!) {
    challengeNode(id: { eq: $id }) {
      challenge {
        title
        description
        instructions
        explanation
        challengeType
        helpCategory
        superBlock
        block
        lang
        fields {
          slug
        }
        fillInTheBlank {
          sentence
          blanks {
            answer
            feedback
          }
        }
        inputType
        tests {
          text
          testString
        }
        transcript
        scene {
          setup {
            background
            characters {
              character
              position {
                x
                y
                z
              }
              opacity
            }
            audio {
              filename
              startTime
              startTimestamp
              finishTimestamp
            }
            alwaysShowDialogue
          }
          commands {
            background
            character
            position {
              x
              y
              z
            }
            opacity
            startTime
            finishTime
            dialogue {
              text
              align
            }
          }
        }
        translationPending
      }
    }
  }
`;
