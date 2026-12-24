import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { useStaticQuery } from 'gatsby';
import { I18nextProvider } from 'react-i18next';
import { afterEach, expect, it, vi } from 'vitest';
import { challengeTypes } from '@freecodecamp/shared/config/challenge-types';
import { SuperBlocks } from '@freecodecamp/shared/config/curriculum';

import introTranslations from '../../../../i18n/locales/english/intro.json';
import translations from '../../../../i18n/locales/english/translations.json';
import i18nTestConfig from '../../../../i18n/config-for-tests';
import { render, screen } from '../../../../utils/test-utils';
import type { ChallengeMeta, ChallengeNode } from '../../../redux/prop-types';
import { curriculumData } from '../../../services/curriculum-data';
import { IndependentLowerJaw } from './independent-lower-jaw';

vi.unmock('react-i18next');
vi.mock('@growthbook/growthbook-react', () => ({
  useFeature: () => ({ on: false })
}));

i18nTestConfig.addResourceBundle('en', 'intro', introTranslations, true, true);
i18nTestConfig.addResourceBundle(
  'en',
  'translations',
  translations,
  true,
  true
);

afterEach(() => {
  vi.unstubAllGlobals();
});

it('shows block progress in the lower jaw only after the challenge tests pass', () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class IntersectionObserver {
      observe = vi.fn();
      disconnect = vi.fn();
    }
  );

  const block = 'learn-html-by-building-a-cat-photo-app';
  const currentBlockIds = ['first', 'second', 'third', 'fourth'];
  const challengeNodes = currentBlockIds.map(id => ({
    challenge: { id, block }
  })) as ChallengeNode[];
  const challengeMeta: ChallengeMeta = {
    id: 'second',
    block,
    superBlock: SuperBlocks.RespWebDesignNew,
    challengeType: challengeTypes.html,
    isFirstStep: false,
    helpCategory: 'HTML-CSS',
    disableLoopProtectTests: false,
    disableLoopProtectPreview: false
  };

  curriculumData.initialize({
    challengeNodes,
    certificateNodes: [],
    superBlockStructures: {}
  });
  vi.mocked(useStaticQuery).mockReturnValue({
    allChallengeNode: { nodes: challengeNodes },
    allCertificateNode: { nodes: [] },
    allSuperBlockStructure: { nodes: [] }
  });

  const store = configureStore({
    reducer: () => ({
      app: {
        user: { sessionUser: { completedChallenges: [{ id: 'first' }] } }
      },
      challenge: { challengeMeta }
    })
  });
  const props = {
    openHelpModal: vi.fn(),
    openResetModal: vi.fn(),
    executeChallenge: vi.fn(),
    askSocrates: vi.fn(),
    saveChallenge: vi.fn(),
    attempts: 0,
    isDonating: false,
    isSignedIn: true,
    challengeMeta,
    completedPercent: 50,
    completedChallengeIds: ['first'],
    currentBlockIds,
    hasSocratesAccess: false,
    socratesHintState: {
      hint: null,
      isLoading: false,
      error: null,
      attempts: null,
      limit: null
    }
  };
  const renderLowerJaw = (pass: boolean) => (
    <I18nextProvider i18n={i18nTestConfig}>
      <IndependentLowerJaw
        {...props}
        tests={[{ pass, text: 'Challenge test', testString: 'test' }]}
      />
    </I18nextProvider>
  );

  const { rerender } = render(renderLowerJaw(false), store);

  expect(
    screen.queryByText('Learn HTML by Building a Cat Photo App')
  ).not.toBeInTheDocument();
  expect(screen.queryByText('50% complete')).not.toBeInTheDocument();

  rerender(renderLowerJaw(true));

  expect(
    screen.getByText('Learn HTML by Building a Cat Photo App')
  ).toBeInTheDocument();
  expect(screen.getByText('50% complete')).toBeInTheDocument();
});
