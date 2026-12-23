import React from 'react';
import { useFeature } from '@growthbook/growthbook-react';
import { useTranslation } from 'react-i18next';
import {
  getLevelProgress,
  getTotalXpForLevel
} from '@freecodecamp/shared/utils/xp';
import { formatXp, useXp } from '../../utils/xp';

import './xp-card.css';

const XpCard = (): JSX.Element | null => {
  const { t } = useTranslation();
  const showXp = useFeature('xp-system').on;
  const xp = useXp();

  if (!showXp) return null;

  const { level, xpIntoLevel, xpForNextLevel } = getLevelProgress(xp);
  const percent = (xpIntoLevel / xpForNextLevel) * 100;
  const total = t('learn.xp-total', { xp: formatXp(xp) });
  const nextLevel = t('learn.next-level', {
    xp: formatXp(getTotalXpForLevel(level + 1))
  });

  return (
    <div className='xp-card' data-playwright-test-label='xp-card'>
      <div className='xp-card-heading'>
        <span className='xp-card-level'>{t('learn.level', { level })}</span>
        <span className='xp-card-total' data-playwright-test-label='xp-total'>
          {total}
        </span>
      </div>
      <div
        className='xp-card-bar'
        role='progressbar'
        aria-valuemin={0}
        aria-valuemax={xpForNextLevel}
        aria-valuenow={xpIntoLevel}
        aria-valuetext={`${total}. ${nextLevel}`}
        aria-label={t('learn.level', { level })}
      >
        <div className='xp-card-bar-fill' style={{ width: `${percent}%` }} />
      </div>
      <p className='xp-card-next'>{nextLevel}</p>
    </div>
  );
};

XpCard.displayName = 'XpCard';

export default XpCard;
