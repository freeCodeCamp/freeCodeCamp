import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from '../helpers';
import GreenPass from '../../assets/icons/green-pass';
import GreenNotCompleted from '../../assets/icons/green-not-completed';
import JavaScriptIcon from '../../assets/icons/javascript';
import PythonIcon from '../../assets/icons/python';
import { formatDisplayDate, toMonthDay, truncate } from './helpers';

interface CalendarDayProps {
  dayNumber: number;
  date: string;
  challengeNumber?: number;
  completedLanguages?: string[];
  isAvailable?: boolean;
  title?: string;
}

function Checkmark({ isCompleted }: { isCompleted: boolean }) {
  return isCompleted ? (
    <span
      className='dc-checkmark completed'
      data-playwright-test-label='calendar-day-completed'
    >
      <GreenPass />
    </span>
  ) : (
    <span
      className='dc-checkmark not-completed'
      data-playwright-test-label='calendar-day-not-completed'
    >
      <GreenNotCompleted />
    </span>
  );
}

export const getCalendarDayAriaLabel = ({
  displayDate,
  challengeNumber,
  title,
  completionLabel,
  languageLabels
}: {
  displayDate: string;
  challengeNumber?: number;
  title: string;
  completionLabel: string;
  languageLabels: string;
}): string =>
  [
    displayDate,
    challengeNumber === undefined ? '' : `#${challengeNumber}`,
    title,
    completionLabel,
    languageLabels
  ]
    .filter(Boolean)
    .join(', ');

function DailyCodingChallengeCalendarDay({
  dayNumber,
  date,
  isAvailable = false,
  title = '',
  completedLanguages = [],
  challengeNumber
}: CalendarDayProps): JSX.Element {
  const { t } = useTranslation();
  const completed = completedLanguages.length > 0;
  const languageLabels = completedLanguages
    .map(language => {
      if (language === 'javascript') return t('curriculum.topic.js');
      if (language === 'python') return t('curriculum.topic.python');
      return language;
    })
    .join(', ');

  if (!isAvailable)
    return (
      <button
        disabled
        className='calendar-day not-available'
        data-playwright-test-label='calendar-day'
        aria-label={`${formatDisplayDate(date)}, (${t('aria.not-available')})`}
      >
        <span className='calendar-day-number' aria-hidden='true'>
          {dayNumber}
        </span>
      </button>
    );

  // isAvailable -> render link to challenge
  return (
    <Link
      to={`/learn/daily-coding-challenge/${toMonthDay(date)}`}
      className='calendar-day available'
      data-playwright-test-label='calendar-day'
      aria-label={getCalendarDayAriaLabel({
        displayDate: formatDisplayDate(date),
        challengeNumber,
        title,
        completionLabel: completed
          ? t('misc.completed')
          : t('misc.not-completed'),
        languageLabels
      })}
    >
      <span className='calendar-day-number' aria-hidden='true'>
        {dayNumber}
      </span>

      <span className='dc-number'>#{challengeNumber}</span>

      <div className='dc-info'>
        <div className='dc-title-wrap'>
          <div className='dc-title' aria-hidden='true'>
            {truncate(title)}
          </div>
        </div>

        <Checkmark isCompleted={completed} />

        <div className='dc-languages'>
          {completedLanguages.includes('javascript') && (
            <div className='dc-language-icon'>
              <JavaScriptIcon />
              <span className='sr-only'>JavaScript</span>
            </div>
          )}
          {completedLanguages.includes('python') && (
            <div className='dc-language-icon'>
              <PythonIcon />
              <span className='sr-only'>Python</span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

DailyCodingChallengeCalendarDay.displayName = 'DailyCodingChallengeCalendarDay';

export default DailyCodingChallengeCalendarDay;
