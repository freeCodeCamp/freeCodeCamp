import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import {
  completedChallengesIdsSelector,
  isSignedInSelector
} from '../../../redux/selectors';
import type { ChallengeMeta } from '../../../redux/prop-types';
import { getXpForChallengeId, useXp, useXpMap } from '../../../utils/xp';
import { challengeMetaSelector } from '../redux/selectors';

// Shows the XP a challenge will earn before it is submitted. The amount is
// captured when this mounts, so it stays the same after the submission adds
// the challenge to the user's completed challenges. Render it with
// key={challengeId} so it resets for each challenge.
const XpEarned = (): JSX.Element | null => {
  const { t } = useTranslation();
  const { id, superBlock } = useSelector(
    challengeMetaSelector
  ) as ChallengeMeta;
  const isSignedIn = useSelector(isSignedInSelector);
  const completedChallengeIds = useSelector(
    completedChallengesIdsSelector
  ) as string[];
  const xpMap = useXpMap();
  const xp = useXp();

  const [earned] = useState(() => {
    const isNew =
      superBlock !== 'daily-coding-challenge' &&
      !completedChallengeIds.includes(id);
    if (!isNew) return null;
    const challengeXp = getXpForChallengeId(xpMap, id);
    return { xp: challengeXp, total: xp + challengeXp };
  });

  if (!isSignedIn || !earned) return null;

  return (
    <p className='xp-earned' data-playwright-test-label='xp-earned'>
      {t('learn.xp-earned', { xp: earned.xp, total: earned.total })}
    </p>
  );
};

XpEarned.displayName = 'XpEarned';

export default XpEarned;
