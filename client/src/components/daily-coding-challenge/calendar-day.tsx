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
  // The link's aria-label already carries the status, so the checkmark is
  // hidden from screen readers to avoid double announcement.
  return isCompleted ? (
    <span
      className='dc-checkmark completed'
      data-playwright-test-label='calendar-day-completed'
      aria-hidden='true'
    >
      <GreenPass />
    </span>
  ) : (
    <span
      className='dc-checkmark not-completed'
      data-playwright-test-label='calendar-day-not-completed'
      aria-hidden='true'
    >
      <GreenNotCompleted />
    </span>
  );
}

// The visible title is truncated to fit the calendar cell, so the link's
// accessible name needs to carry the full details for screen reader users.
// Only known languages are mapped; unknown ones are skipped rather than
// mislabeled.
export const getCalendarDayAriaLabel = ({
  displayDate,
  challengeNumber,
  title,
  statusLabel,
  languageLabels
}: {
  displayDate: string;
  challengeNumber?: number;
  title: string;
  statusLabel: string;
  languageLabels: string[];
}): string =>
  [
    displayDate,
    challengeNumber === undefined ? '' : `#${challengeNumber}`,
    title,
    statusLabel,
    ...languageLabels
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
    .filter(language => language === 'javascript' || language === 'python')
    .map(language =>
      language === 'javascript'
        ? t('curriculum.catalog.topic.js')
        : t('curriculum.catalog.topic.python')
    );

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
        statusLabel: completed
          ? t('learn.completed')
          : t('learn.not-completed'),
        languageLabels
      })}
    >
      <span className='calendar-day-number' aria-hidden='true'>
        {dayNumber}
      </span>

      <span className='dc-number' aria-hidden='true'>
        #{challengeNumber}
      </span>

      <div className='dc-info'>
        <div className='dc-title-wrap'>
          <div className='dc-title' aria-hidden='true'>
            {truncate(title)}
          </div>
        </div>

        <Checkmark isCompleted={completed} />

        <div
          className='dc-languages'
          data-playwright-test-label='dc-languages'
          aria-hidden='true'
        >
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
