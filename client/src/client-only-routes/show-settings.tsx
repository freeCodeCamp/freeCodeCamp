import React, { useCallback, useEffect, useRef, useState } from 'react';
import Helmet from 'react-helmet';
import { Trans, useTranslation } from 'react-i18next';
import { connect } from 'react-redux';
import { createSelector } from 'reselect';

import { Spacer } from '@freecodecamp/ui';
import { IfFeatureEnabled } from '@growthbook/growthbook-react';
import store from 'store';
import { scroller, Element as ScrollElement } from 'react-scroll';
import envData from '../../config/env.json';
import { createFlashMessage } from '../components/Flash/redux';
import { FullWidthRow, Loader } from '../components/helpers';
import Certification from '../components/settings/certification';
import Account from '../components/settings/account';
import DangerZone from '../components/settings/danger-zone';
import Email from '../components/settings/email';
import Honesty from '../components/settings/honesty';
import Privacy from '../components/settings/privacy';
import UserToken from '../components/settings/user-token';
import ExamToken from '../components/settings/exam-token';
import SettingsSidebarNav from '../components/settings/settings-sidebar-nav';
import { useStickyScrollOffset } from '../components/sidebar-panel';
import About from '../components/profile/components/about';
import ClassroomMode from '../components/settings/classroom-mode';
import { hardGoTo as navigate } from '../redux/actions';
import {
  signInLoadingSelector,
  userSelector,
  userTokenSelector
} from '../redux/selectors';
import type { User } from '../redux/prop-types';
import {
  submitNewAbout,
  updateMyClassroomMode,
  updateMyHonesty,
  updateMyQuincyEmail,
  updateMySound,
  updateMyKeyboardShortcuts,
  verifyCert,
  resetMyEditorLayout
} from '../redux/settings/actions';

import './show-settings.css';

const { apiLocation } = envData;

// TODO: update types for actions
type ShowSettingsProps = {
  createFlashMessage: typeof createFlashMessage;
  navigate: (location: string) => void;
  showLoading: boolean;
  toggleSoundMode: (sound: boolean) => void;
  resetEditorLayout: () => void;
  toggleKeyboardShortcuts: (keyboardShortcuts: boolean) => void;
  updateIsClassroomAccount: () => void;
  updateIsHonest: () => void;
  updateQuincyEmail: (isSendQuincyEmail: boolean) => void;
  user: User | null;
  verifyCert: typeof verifyCert;
  path?: string;
  userToken: string | null;
};

const mapStateToProps = createSelector(
  signInLoadingSelector,
  userSelector,
  userTokenSelector,
  (showLoading: boolean, user: User | null, userToken: string | null) => ({
    showLoading,
    user,
    userToken
  })
);

const mapDispatchToProps = {
  createFlashMessage,
  navigate,
  submitNewAbout,
  toggleSoundMode: (sound: boolean) => updateMySound({ sound }),
  toggleKeyboardShortcuts: (keyboardShortcuts: boolean) =>
    updateMyKeyboardShortcuts({ keyboardShortcuts }),
  updateIsClassroomAccount: () =>
    updateMyClassroomMode({ isClassroomAccount: true }),
  updateIsHonest: updateMyHonesty,
  updateQuincyEmail: (sendQuincyEmail: boolean) =>
    updateMyQuincyEmail({ sendQuincyEmail }),
  resetEditorLayout: () => resetMyEditorLayout(),
  verifyCert
};

export function ShowSettings(props: ShowSettingsProps): JSX.Element {
  const { t } = useTranslation();
  const {
    createFlashMessage,
    toggleSoundMode,
    toggleKeyboardShortcuts,
    resetEditorLayout,
    user,
    navigate,
    showLoading,
    updateQuincyEmail,
    updateIsClassroomAccount,
    updateIsHonest,
    verifyCert,
    userToken
  } = props;

  const scrollOffset = useStickyScrollOffset(['--header-height']);
  const [isOffsetReady, setIsOffsetReady] = useState(false);
  const hasScrolledInitialRef = useRef(false);

  useEffect(() => {
    setIsOffsetReady(true);
  }, []);

  const scrollToHash = useCallback(
    (hash: string) => {
      const id = hash.replace('#', '');
      if (id) {
        scroller.scrollTo(id, {
          smooth: true,
          duration: 500,
          offset: scrollOffset
        });
      }
    },
    [scrollOffset]
  );

  useEffect(() => {
    if (
      !isOffsetReady ||
      hasScrolledInitialRef.current ||
      showLoading ||
      !user
    ) {
      return;
    }

    hasScrolledInitialRef.current = true;

    if (window.location.hash) {
      scrollToHash(window.location.hash);
    }
  }, [isOffsetReady, showLoading, user, scrollToHash]);

  useEffect(() => {
    const handleHashChange = (event: HashChangeEvent) => {
      scrollToHash(new URL(event.newURL).hash);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [scrollToHash]);

  useEffect(() => {
    if (!user) navigate(`${apiLocation}/signin`);
  }, [user, navigate]);

  if (showLoading || !user) {
    return <Loader fullScreen={true} />;
  }

  const {
    completedChallenges,
    email,
    is2018DataVisCert,
    isA2EnglishCert,
    isApisMicroservicesCert,
    isJavascriptCertV9,
    isJsAlgoDataStructCert,
    isBackEndCert,
    isDataVisCert,
    isFrontEndCert,
    isInfosecQaCert,
    isQaCertV7,
    isInfosecCertV7,
    isFrontEndLibsCert,
    isFullStackCert,
    isRespWebDesignCert,
    isRespWebDesignCertV9,
    isPyFundamentalsCert,
    isPythonCertV9,
    isRelationalDatabaseCertV9,
    isSciCompPyCertV7,
    isDataAnalysisPyCertV7,
    isMachineLearningPyCertV7,
    isRelationalDatabaseCertV8,
    isCollegeAlgebraPyCertV8,
    isFoundationalCSharpCertV8,
    isJsAlgoDataStructCertV8,
    isFrontEndLibsCertV9,
    isBackEndDevApisCertV9,
    isFullStackDeveloperCertV9,
    isB1EnglishCert,
    isA2SpanishCert,
    isA2ChineseCert,
    isA1ChineseCert,
    isEmailVerified,
    isClassroomAccount,
    isHonest,
    sendQuincyEmail,
    username,
    keyboardShortcuts,
    socrates
  } = user;

  const sound = (store.get('fcc-sound') as boolean) ?? false;
  const editorLayout = (store.get('challenge-layout') as boolean) ?? false;
  return (
    <>
      <Helmet title={`${t('buttons.settings')} | freeCodeCamp.org`} />
      <div className='settings-container' id='settings-container'>
        <SettingsSidebarNav userToken={userToken} />
        <main className='settings-main'>
          <Spacer size='l' />
          <FullWidthRow>
            <ScrollElement name='username'>
              <h1
                id='content-start'
                className='text-center'
                style={{ overflowWrap: 'break-word' }}
                data-playwright-test-label='settings-heading'
              >
                {t('settings.for', { username: username })}
              </h1>
              <Trans
                i18nKey='settings.profile-note'
                parent='p'
                className='text-center'
              >
                <a href={`/${username}`}>your profile</a>
              </Trans>
            </ScrollElement>
          </FullWidthRow>
          <Spacer size='l' />
          <ScrollElement name='personal'>
            <About
              user={user}
              setIsEditing={() => {}}
              sectionTitle={t('settings.headings.personal')}
            />
          </ScrollElement>
          <Spacer size='l' />
          <ScrollElement name='account'>
            <Account
              keyboardShortcuts={keyboardShortcuts}
              sound={sound}
              editorLayout={editorLayout}
              resetEditorLayout={resetEditorLayout}
              toggleKeyboardShortcuts={toggleKeyboardShortcuts}
              toggleSoundMode={toggleSoundMode}
              socrates={socrates}
            />
          </ScrollElement>
          <Spacer size='l' />
          <ScrollElement name='privacy'>
            <Privacy />
          </ScrollElement>
          <Spacer size='l' />
          <ScrollElement name='email'>
            <Email
              email={email}
              isEmailVerified={isEmailVerified}
              sendQuincyEmail={sendQuincyEmail}
              updateQuincyEmail={updateQuincyEmail}
            />
          </ScrollElement>
          <Spacer size='l' />
          <ScrollElement name='honesty'>
            <Honesty isHonest={isHonest} updateIsHonest={updateIsHonest} />
          </ScrollElement>
          <ScrollElement name='classroom-mode'>
            <IfFeatureEnabled feature='classroom-mode'>
              <Spacer size='m' />
              <ClassroomMode
                isClassroomAccount={isClassroomAccount}
                updateIsClassroomAccount={updateIsClassroomAccount}
              />
            </IfFeatureEnabled>
          </ScrollElement>
          <Spacer size='l' />
          <ScrollElement name='exam-token'>
            <ExamToken email={email} />
          </ScrollElement>
          <Spacer size='l' />
          <ScrollElement name='certifications'>
            <Certification
              completedChallenges={completedChallenges}
              createFlashMessage={createFlashMessage}
              is2018DataVisCert={is2018DataVisCert}
              isA2EnglishCert={isA2EnglishCert}
              isApisMicroservicesCert={isApisMicroservicesCert}
              isBackEndCert={isBackEndCert}
              isDataAnalysisPyCertV7={isDataAnalysisPyCertV7}
              isDataVisCert={isDataVisCert}
              isCollegeAlgebraPyCertV8={isCollegeAlgebraPyCertV8}
              isFoundationalCSharpCertV8={isFoundationalCSharpCertV8}
              isFrontEndCert={isFrontEndCert}
              isFrontEndLibsCert={isFrontEndLibsCert}
              isFullStackCert={isFullStackCert}
              isJavascriptCertV9={isJavascriptCertV9}
              isHonest={isHonest}
              isInfosecCertV7={isInfosecCertV7}
              isInfosecQaCert={isInfosecQaCert}
              isJsAlgoDataStructCert={isJsAlgoDataStructCert}
              isMachineLearningPyCertV7={isMachineLearningPyCertV7}
              isPyFundamentalsCert={isPyFundamentalsCert}
              isPythonCertV9={isPythonCertV9}
              isQaCertV7={isQaCertV7}
              isRelationalDatabaseCertV8={isRelationalDatabaseCertV8}
              isRelationalDatabaseCertV9={isRelationalDatabaseCertV9}
              isRespWebDesignCert={isRespWebDesignCert}
              isRespWebDesignCertV9={isRespWebDesignCertV9}
              isSciCompPyCertV7={isSciCompPyCertV7}
              isJsAlgoDataStructCertV8={isJsAlgoDataStructCertV8}
              isFrontEndLibsCertV9={isFrontEndLibsCertV9}
              isBackEndDevApisCertV9={isBackEndDevApisCertV9}
              isFullStackDeveloperCertV9={isFullStackDeveloperCertV9}
              isB1EnglishCert={isB1EnglishCert}
              isA2SpanishCert={isA2SpanishCert}
              isA2ChineseCert={isA2ChineseCert}
              isA1ChineseCert={isA1ChineseCert}
              username={username}
              verifyCert={verifyCert}
            />
            <Spacer size='l' />
          </ScrollElement>
          {userToken && (
            <>
              <ScrollElement name='user-token'>
                <UserToken />
              </ScrollElement>
              <Spacer size='l' />
            </>
          )}
          <ScrollElement name='danger-zone'>
            <DangerZone />
          </ScrollElement>
        </main>
      </div>
    </>
  );
}

ShowSettings.displayName = 'ShowSettings';

export default connect(mapStateToProps, mapDispatchToProps)(ShowSettings);
