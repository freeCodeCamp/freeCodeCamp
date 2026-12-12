import React, { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import {
  Button,
  ControlLabel,
  FormControl,
  FormGroup,
  Modal,
  Spacer
} from '@freecodecamp/ui';

type DeleteModalProps = {
  delete: (x?: never) => void;
  onHide: () => void;
  show: boolean;
};

function DeleteModal(props: DeleteModalProps): JSX.Element {
  const { show } = props;
  const email = 'support@freecodecamp.org';
  const { t } = useTranslation();
  const [verifyText, setVerifyText] = useState('');

  const handleVerifyTextChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setVerifyText(event.target.value);
  };

  const handleHide = () => {
    setVerifyText('');
    props.onHide();
  };

  const handleDeleteAccount = () => {
    props.delete();
    handleHide();
  };

  return (
    <Modal onClose={handleHide} open={show} variant='danger' size='large'>
      <Modal.Header showCloseButton={true} closeButtonClassNames='close'>
        {t('settings.danger.delete-title')}
      </Modal.Header>
      <Modal.Body>
        <p>{t('settings.danger.delete-p1')}</p>
        <p>{t('settings.danger.delete-p2')}</p>
        <p>
          <Trans i18nKey='settings.danger.delete-p3' values={{ email }}>
            <a href={`mailto:${email}`} title={email}>
              {'{{email}}'}
            </a>
          </Trans>
        </p>
      </Modal.Body>
      <Modal.Footer>
        <Button
          block={true}
          size='large'
          variant='primary'
          onClick={handleHide}
          type='button'
        >
          {t('settings.danger.nevermind')}
        </Button>
        <Spacer size='xs' />
        <FormGroup controlId='verify-delete'>
          <ControlLabel htmlFor='verify-delete-input'>
            {t('settings.danger.verify-text', {
              verifyText: t('settings.danger.verify-delete-text')
            })}
          </ControlLabel>
          <Spacer size='xs' />
          <FormControl
            onChange={handleVerifyTextChange}
            value={verifyText}
            id='verify-delete-input'
          />
        </FormGroup>
        <Spacer size='xs' />
        <Button
          block={true}
          size='large'
          variant='danger'
          onClick={handleDeleteAccount}
          disabled={verifyText !== t('settings.danger.verify-delete-text')}
          type='button'
        >
          {t('settings.danger.certain')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

DeleteModal.displayName = 'DeleteModal';

export default DeleteModal;
