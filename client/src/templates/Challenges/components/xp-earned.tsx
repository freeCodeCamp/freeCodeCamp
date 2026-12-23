import React, { useState } from 'react';
import { useFeature } from '@growthbook/growthbook-react';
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

// Shows the XP a challenge will earn before it is submitted. The amount is
// captured when this mounts, so it stays the same after the submission adds
// the challenge to the user's completed challenges. Render it with
// key={challengeId} so it resets for each challenge.
const XpEarned = (): JSX.Element | null => {
  const { t } = useTranslation();
  const showXp = useFeature('xp-system').on;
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

  if (!showXp || !isSignedIn || !earned) return null;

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
