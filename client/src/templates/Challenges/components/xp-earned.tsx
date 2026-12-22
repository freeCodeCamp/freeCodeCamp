import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import { getIsDailyCodingChallenge } from '@freecodecamp/shared/config/challenge-types';
import {
  DAILY_CHALLENGE_XP,
  getLevelProgress
} from '@freecodecamp/shared/utils/xp';
import {
  completedChallengesIdsSelector,
  completedDailyCodingChallengesSelector,
  isSignedInSelector
} from '../../../redux/selectors';
import type {
  ChallengeMeta,
  CompletedDailyCodingChallenge
} from '../../../redux/prop-types';
import {
  formatXp,
  getXpForChallengeId,
  useXp,
  useXpMap
} from '../../../utils/xp';
import { challengeMetaSelector } from '../redux/selectors';

import './xp-earned.css';

const XpEarned = (): JSX.Element | null => {
  const { t } = useTranslation();
  const { id, challengeType } = useSelector(
    challengeMetaSelector
  ) as ChallengeMeta;
  const isSignedIn = useSelector(isSignedInSelector);
  const completedChallengeIds = useSelector(
    completedChallengesIdsSelector
  ) as string[];
  const completedDailyCodingChallenges = useSelector(
    completedDailyCodingChallengesSelector
  ) as CompletedDailyCodingChallenge[];
  const xpMap = useXpMap();
  const xp = useXp();

  const [earned] = useState(() => {
    const isDaily =
      challengeType !== undefined && getIsDailyCodingChallenge(challengeType);
    const isNew = isDaily
      ? !completedDailyCodingChallenges.some(challenge => challenge.id === id)
      : !completedChallengeIds.includes(id);
    if (!isNew) return null;
    const challengeXp = isDaily
      ? DAILY_CHALLENGE_XP
      : getXpForChallengeId(xpMap, id);
    const levelBefore = getLevelProgress(xp).level;
    const levelAfter = getLevelProgress(xp + challengeXp).level;

    return {
      xp: challengeXp,
      newLevel: levelAfter > levelBefore ? levelAfter : null
    };
  });

  if (!isSignedIn || !earned) return null;

  return (
    <p className='xp-earned'>
      <span data-playwright-test-label='xp-earned'>
        {t('learn.xp-earned', { xp: formatXp(earned.xp) })}
      </span>
      {earned.newLevel && (
        <>
          {'. '}
          <span data-playwright-test-label='xp-level-up'>
            {t('learn.level-up', { level: earned.newLevel })}
          </span>
        </>
      )}
    </p>
  );
};

XpEarned.displayName = 'XpEarned';

export default XpEarned;
