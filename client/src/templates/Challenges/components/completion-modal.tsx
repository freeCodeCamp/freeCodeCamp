import React, { useEffect, useCallback, useRef, useState } from 'react';
import type { TFunction } from 'i18next';
import { withTranslation } from 'react-i18next';
import { connect } from 'react-redux';
import { createSelector } from 'reselect';
import { Button, Modal, Spacer } from '@freecodecamp/ui';

import Login from '../../../components/Header/components/login';
import {
  isSignedInSelector,
  completedChallengesIdsSelector
} from '../../../redux/selectors';
import { ChallengeFiles } from '../../../redux/prop-types';
import { closeModal } from '../redux/actions';
import {
  isCompletionModalOpenSelector,
  successMessageSelector,
  challengeFilesSelector,
  challengeMetaSelector,
  isSubmittingSelector
} from '../redux/selectors';
import Progress from '../../../components/Progress';
import GreenPass from '../../../assets/icons/green-pass';
import { MAX_MOBILE_WIDTH } from '../../../../config/misc';
import './completion-modal.css';
import callGA from '../../../analytics/call-ga';
import { useSubmit } from '../utils/fetch-all-curriculum-data';
import XpEarned from './xp-earned';

const mapStateToProps = createSelector(
  challengeFilesSelector,
  challengeMetaSelector,
  completedChallengesIdsSelector,
  isCompletionModalOpenSelector,
  isSignedInSelector,
  successMessageSelector,
  isSubmittingSelector,
  (
    challengeFiles: ChallengeFiles,
    {
      dashedName,
      id
    }: {
      dashedName: string;
      id: string;
    },
    completedChallengesIds: string[],
    isOpen: boolean,
    isSignedIn: boolean,
    message: string,
    isSubmitting: boolean
  ) => ({
    challengeFiles,
    id,
    dashedName,
    completedChallengesIds,
    isOpen,
    isSignedIn,
    message,
    isSubmitting
  })
);

const mapDispatchToProps = {
  close: () => closeModal('completion')
};

type StateProps = ReturnType<typeof mapStateToProps>;

interface CompletionModalProps extends StateProps {
  close: () => void;
  // Result summary shown by challenges that are scored, e.g. quizzes.
  quizResult?: string;
  t: TFunction;
}

interface DownloadableChallengeFile {
  name: string;
  ext: string;
  contents: string;
}

export function CompletionModal({
  challengeFiles,
  close,
  dashedName,
  id,
  isOpen,
  isSignedIn,
  isSubmitting,
  message,
  quizResult,
  t
}: CompletionModalProps): JSX.Element {
  const [downloadURL, setDownloadURL] = useState<string>();
  // Focusing the result when the modal opens makes screen readers announce
  // it together with the modal title.
  const quizResultRef = useRef<HTMLParagraphElement | null>(null);
  const submitChallenge = useSubmit();
  // We can't useMemo here, because it does not guarantee that the URL object
  // will be revoked when the dependencies change.
  useEffect(() => {
    // downloadURL is not in the dependency array because it should only change
    // if the challengeFiles change. It is in the useEffect so that we cannot
    // leak URL objects.
    if (downloadURL) URL.revokeObjectURL(downloadURL);
    if (challengeFiles?.length) {
      const allFileContents = combineFileData(challengeFiles);
      const blob = new Blob([allFileContents], { type: 'text/json' });
      setDownloadURL(URL.createObjectURL(blob));
    }
    // oxlint-disable-next-line react/exhaustive-deps
  }, [challengeFiles]);

  useEffect(() => {
    return () => {
      close();
    };
  }, [close]);

  useEffect(() => {
    if (isOpen) {
      callGA({ event: 'pageview', pagePath: '/completion-modal' });
    }
  }, [isOpen]);

  const handleKeypress = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        // Since Hotkeys also listens to Ctrl + Enter we have to stop this event
        // getting to it.
        e.stopPropagation();
        submitChallenge();
      }
    },
    [close, submitChallenge]
  );

  const isMacOS = navigator.userAgent.includes('Mac OS');

  const isDesktop = window.innerWidth > MAX_MOBILE_WIDTH;

  let buttonText;
  if (isDesktop) {
    if (isMacOS) {
      buttonText = isSignedIn
        ? t('buttons.submit-and-go-cmd')
        : t('buttons.go-to-next-cmd');
    } else {
      buttonText = isSignedIn
        ? t('buttons.submit-and-go-ctrl')
        : t('buttons.go-to-next-ctrl');
    }
  } else {
    buttonText = isSignedIn
      ? t('buttons.submit-and-go')
      : t('buttons.go-to-next');
  }

  return (
    <Modal
      onClose={close}
      open={!!isOpen}
      size='large'
      onKeyDown={isOpen ? handleKeypress : undefined}
      initialFocus={quizResult ? quizResultRef : undefined}
    >
      <Modal.Header closeButtonClassNames='close'>{message}</Modal.Header>
      <Modal.Body className='completion-modal-body'>
        {quizResult ? (
          <p
            ref={quizResultRef}
            tabIndex={-1}
            className='completion-quiz-result'
          >
            {quizResult}
          </p>
        ) : null}
        <GreenPass
          className='completion-success-icon'
          data-testid='fcc-completion-success-icon'
          data-playwright-test-label='completion-success-icon'
        />
        <div className='completion-block-details'>
          <XpEarned key={id} />
          <Progress />
        </div>
      </Modal.Body>
      <Modal.Footer>
        {isSignedIn ? null : (
          <div className='completion-modal-login-btn'>
            <Login block={true}>{t('learn.sign-in-save')}</Login>
            <Spacer size='xxs' />
          </div>
        )}
        <Button
          block={true}
          size='large'
          variant='primary'
          disabled={isSubmitting}
          onClick={() => submitChallenge()}
        >
          {buttonText}
        </Button>
        <Spacer size='xxs' />
        {downloadURL ? (
          <Button
            block={true}
            size='large'
            variant='primary'
            download={`${dashedName}.txt`}
            href={downloadURL}
          >
            {t('learn.download-solution')}
          </Button>
        ) : null}
      </Modal.Footer>
    </Modal>
  );
}

CompletionModal.displayName = 'CompletionModal';

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(withTranslation()(CompletionModal));

export function combineFileData(challengeFiles: DownloadableChallengeFile[]) {
  return challengeFiles.reduce<string>(function (
    allFiles: string,
    currentFile: DownloadableChallengeFile
  ) {
    const beforeText = `** start of ${currentFile.name + '.' + currentFile.ext} **\n\n`;
    const afterText = `\n\n** end of ${currentFile.name + '.' + currentFile.ext} **\n\n`;
    allFiles +=
      challengeFiles.length > 0
        ? `${beforeText}${currentFile.contents}${afterText}`
        : currentFile.contents;
    return allFiles;
  }, '');
}
