import React from 'react';
import { Trans } from 'react-i18next';
import {
  languageSuperBlocks,
  SuperBlocks
} from '@freecodecamp/shared/config/curriculum';

import { Link } from '../../../components/helpers';

import './exam-registration.css';

const EXAM_REGISTRATION_URL = 'https://exams.freecodecamp.org/';

interface ExamRegistrationProps {
  superBlock: SuperBlocks;
}

// The language curricula don't have an exam module like the core curricula,
// so the exam registration note goes at the bottom of the page instead.
function ExamRegistration({
  superBlock
}: ExamRegistrationProps): JSX.Element | null {
  if (!languageSuperBlocks.includes(superBlock)) return null;

  return (
    <section className='exam-registration'>
      <p>
        <Trans i18nKey='learn.register-for-exams'>
          <Link to={EXAM_REGISTRATION_URL} external>
            {EXAM_REGISTRATION_URL}
          </Link>
        </Trans>
      </p>
    </section>
  );
}

ExamRegistration.displayName = 'ExamRegistration';

export default ExamRegistration;
