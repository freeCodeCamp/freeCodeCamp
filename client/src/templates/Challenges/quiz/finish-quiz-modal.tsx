import React, { useEffect, useRef } from 'react';
import { connect } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Button, Modal, Spacer } from '@freecodecamp/ui';

import { closeModal } from '../redux/actions';
import { isFinishQuizModalOpenSelector } from '../redux/selectors';

interface FinishQuizModalProps {
  closeFinishQuizModal: () => void;
  isFinishQuizModalOpen: boolean;
  onFinish: () => void;
  onAfterClose?: () => void;
}

// The modal content is unmounted only after the leave transition has ended,
// so the cleanup below runs once the modal is fully closed.
const AfterCloseListener = ({
  onAfterClose
}: {
  onAfterClose?: () => void;
}) => {
  const onAfterCloseRef = useRef(onAfterClose);
  onAfterCloseRef.current = onAfterClose;

  useEffect(() => () => onAfterCloseRef.current?.(), []);

  return null;
};

const mapStateToProps = (state: unknown) => ({
  isFinishQuizModalOpen: isFinishQuizModalOpenSelector(state) as boolean
});

const mapDispatchToProps = {
  closeFinishQuizModal: () => closeModal('finishQuiz')
};

const FinishQuizModal = ({
  closeFinishQuizModal,
  isFinishQuizModalOpen,
  onFinish,
  onAfterClose
}: FinishQuizModalProps) => {
  const { t } = useTranslation();

  return (
    <Modal onClose={closeFinishQuizModal} open={isFinishQuizModalOpen}>
      <Modal.Header closeButtonClassNames='close'>
        {t('learn.quiz.finish-modal-header')}
      </Modal.Header>
      <Modal.Body alignment='center'>
        {t('learn.quiz.finish-modal-body')}
        <AfterCloseListener onAfterClose={onAfterClose} />
      </Modal.Body>
      <Modal.Footer>
        <Button block size='medium' variant='primary' onClick={onFinish}>
          {t('learn.quiz.finish-modal-yes')}
        </Button>
        <Spacer size='xxs' />
        <Button
          block
          size='medium'
          variant='primary'
          onClick={closeFinishQuizModal}
        >
          {t('learn.quiz.finish-modal-no')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

FinishQuizModal.displayName = 'FinishQuizModal';

export default connect(mapStateToProps, mapDispatchToProps)(FinishQuizModal);
