import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatXp, useXp } from '../../utils/xp';

const XpCard = (): JSX.Element => {
  const { t } = useTranslation();
  const xp = useXp();

  return (
    <p className='text-center xp-total' data-playwright-test-label='xp-total'>
      {t('learn.xp-total', { xp: formatXp(xp) })}
    </p>
  );
};

XpCard.displayName = 'XpCard';

export default XpCard;
