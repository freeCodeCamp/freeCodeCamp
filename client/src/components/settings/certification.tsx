import { find } from 'lodash-es';
import React, { MouseEvent, useState } from 'react';
import { withTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Element } from 'react-scroll';
import { connect } from 'react-redux';
import { Table, Button, Callout, Spacer } from '@freecodecamp/ui';

import { regenerateMissingProperties } from '@freecodecamp/shared/utils/polyvinyl';
import ProjectPreviewModal from '../../templates/Challenges/components/project-preview-modal';
import ExamResultsModal from '../SolutionViewer/exam-results-modal';
import { openModal } from '../../templates/Challenges/redux/actions';
import {
  certsToProjects,
  unavailableExamIds
} from '../../../config/cert-and-project-map';
import ProjectModal from '../SolutionViewer/project-modal';
import { FullWidthRow, Link } from '../helpers';
import { SolutionDisplayWidget } from '../solution-display-widget';
import {
  Certification,
  certClaimingUnavailable,
  currentCertifications,
  isCertClaimable,
  isCertified,
  legacyCertifications,
  upcomingCertifications,
  type CertificationFlags
} from '@freecodecamp/shared/config/certification-settings';
import env from '../../../config/env.json';

import type {
  ChallengeData,
  CompletedChallenge,
  GeneratedExamResults,
  User
} from '../../redux/prop-types';
import { verifyCert } from '../../redux/settings/actions';
import SectionHeader from './section-header';

import './certification.css';

const { showUpcomingChanges } = env;

const mapDispatchToProps = {
  openModal
};

type CertificationSettingsProps = {
  t: TFunction;
  verifyCert: typeof verifyCert;
  openModal: typeof openModal;
} & CertificationFlags &
  Pick<User, 'completedChallenges' | 'username'>;

const LegacyFullStack = (props: CertificationSettingsProps) => {
  const {
    isFullStackCert,
    username,
    verifyCert,
    is2018DataVisCert,
    isApisMicroservicesCert,
    isFrontEndLibsCert,
    isInfosecQaCert,
    isJsAlgoDataStructCert,
    isRespWebDesignCert,
    t
  } = props;

  const fullStackClaimable =
    is2018DataVisCert &&
    isApisMicroservicesCert &&
    isFrontEndLibsCert &&
    isInfosecQaCert &&
    isJsAlgoDataStructCert &&
    isRespWebDesignCert;

  const certSlug = Certification.LegacyFullStack;
  const certLocation = `/certification/${username}/${certSlug}`;

  const handleClaim =
    (certSlug: Certification) => (e: MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();

      return verifyCert(certSlug);
    };

  return (
    <Element name={`cert-${certSlug}`}>
      <FullWidthRow key={certSlug}>
        <Spacer size='m' />
        <h3 className='text-center'>
          {t(`certification.title.${Certification.LegacyFullStack}`)}
        </h3>
        <div>
          <p>
            {t('settings.claim-legacy', {
              cert: t(
                `certification.title.${Certification.LegacyFullStack}-cert`
              )
            })}
          </p>
          <ul>
            <li>{t(`certification.title.${Certification.RespWebDesign}`)}</li>
            <li>
              {t(`certification.title.${Certification.JsAlgoDataStruct}`)}
            </li>
            <li>{t(`certification.title.${Certification.FrontEndDevLibs}`)}</li>
            <li>{t(`certification.title.${Certification.DataVis}`)}</li>
            <li>{t(`certification.title.${Certification.BackEndDevApis}`)}</li>
            <li>{t(`certification.title.${Certification.LegacyInfoSecQa}`)}</li>
          </ul>
        </div>

        <div>
          {isFullStackCert ? (
            <Button
              size='small'
              variant='primary'
              block={true}
              href={certLocation}
              id={'button-' + certSlug}
              target='_blank'
            >
              {t('buttons.show-cert')}{' '}
              <span className='sr-only'>
                {t(`certification.title.${Certification.LegacyFullStack}`)}
              </span>
            </Button>
          ) : (
            <Button
              size='small'
              variant='primary'
              block={true}
              disabled={!isCertClaimable(certSlug) || !fullStackClaimable}
              id={'button-' + certSlug}
              onClick={handleClaim(certSlug)}
            >
              {isCertClaimable(certSlug)
                ? t('buttons.claim-cert')
                : t('buttons.claiming-unavailable')}{' '}
              <span className='sr-only'>
                {t(`certification.title.${Certification.LegacyFullStack}`)}
              </span>
            </Button>
          )}
        </div>
        <Spacer size='m' />
      </FullWidthRow>
    </Element>
  );
};

function CertificationSettings(props: CertificationSettingsProps) {
  const [projectTitle, setProjectTitle] = useState('');
  const [challengeFiles, setChallengeFiles] = useState<
    CompletedChallenge['challengeFiles'] | null
  >(null);
  const [challengeData, setChallengeData] = useState<ChallengeData | null>(
    null
  );
  const [solution, setSolution] = useState<string | null>();
  const [examResults, setExamResults] = useState<GeneratedExamResults | null>();
  const [isOpen, setIsOpen] = useState(false);
  function initialiseState() {
    setProjectTitle('');
    setChallengeFiles(null);
    setSolution(null);
    setExamResults(null);
    setIsOpen(false);
  }

  const handleSolutionModalHide = () => initialiseState();

  const getProjectSolution = (projectId: string, projectTitle: string) => {
    const { completedChallenges, openModal } = props;
    const completedProject = find(
      completedChallenges,
      ({ id }) => projectId === id
    );
    if (!completedProject) {
      return null;
    }
    const { solution, challengeFiles, examResults } = completedProject;
    const showUserCode = () => {
      setProjectTitle(projectTitle);
      setChallengeFiles(challengeFiles);
      setSolution(solution);
      setIsOpen(true);
    };

    // Type == ChallengeFile or CompletedChallenge?
    const challengeData = completedProject
      ? {
          ...completedProject,
          challengeFiles:
            completedProject?.challengeFiles?.map(
              regenerateMissingProperties
            ) ?? null
        }
      : null;

    const showProjectPreview = () => {
      setProjectTitle(projectTitle);
      setChallengeData(challengeData);
      openModal('projectPreview');
    };

    const showExamResults = () => {
      setProjectTitle(projectTitle);
      setExamResults(examResults);
      openModal('examResults');
    };

    return (
      <SolutionDisplayWidget
        completedChallenge={completedProject}
        projectTitle={projectTitle}
        showExamResults={showExamResults}
        showUserCode={showUserCode}
        showProjectPreview={showProjectPreview}
        displayContext='settings'
      ></SolutionDisplayWidget>
    );
  };

  const Certification = ({
    certSlug,
    t
  }: {
    certSlug: Exclude<Certification, Certification.LegacyFullStack>;
    t: TFunction;
  }) => {
    return (
      <Element name={`cert-${certSlug}`}>
        <section>
          <FullWidthRow>
            <Spacer size='m' />
            <h3 className='text-center'>
              {t(`certification.title.${certSlug}`, certSlug)}
            </h3>
            <Table>
              <thead>
                <tr>
                  <th>{t('settings.labels.project-name')}</th>
                  <th>{t('settings.labels.solution')}</th>
                </tr>
              </thead>
              <tbody>
                <ProjectsFor
                  certSlug={certSlug}
                  isCert={isCertified(props, certSlug)}
                />
              </tbody>
            </Table>
          </FullWidthRow>
        </section>
      </Element>
    );
  };

  function ProjectsFor({
    certSlug,
    isCert
  }: {
    certSlug: Exclude<Certification, Certification.LegacyFullStack>;
    isCert: boolean;
  }) {
    const { username, t, verifyCert } = props;
    const certLocation = `/certification/${username}/${certSlug}`;

    const handleClaim = (e: MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();

      return verifyCert(certSlug);
    };

    return (
      <>
        {certsToProjects[certSlug].map(({ link, title, id }) => (
          <tr className='project-row' key={id}>
            <td className='project-title col-xs-8'>
              {unavailableExamIds.has(id) ? (
                t(`certification.project.title.${title}`, title)
              ) : (
                <Link to={link}>
                  {t(`certification.project.title.${title}`, title)}
                </Link>
              )}
            </td>
            <td className='project-solution col-xs-4'>
              {getProjectSolution(id, title)}
            </td>
          </tr>
        ))}
        <tr key={`cert-${certSlug}-button`}>
          <td colSpan={2}>
            {isCert ? (
              <Button block={true} variant='primary' href={certLocation}>
                {t('buttons.show-cert')}{' '}
                <span className='sr-only'>
                  {t(`certification.title.${certSlug}`)}
                </span>
              </Button>
            ) : (
              <Button
                block={true}
                variant='primary'
                disabled={!isCertClaimable(certSlug)}
                onClick={handleClaim}
              >
                {isCertClaimable(certSlug)
                  ? t('buttons.claim-cert')
                  : t('buttons.claiming-unavailable')}{' '}
                <span className='sr-only'>
                  {t(`certification.title.${certSlug}`)}
                </span>
              </Button>
            )}
          </td>
        </tr>
      </>
    );
  }

  const { t } = props;

  return (
    <section className='certification-settings'>
      <SectionHeader>{t('settings.headings.certs')}</SectionHeader>
      {certClaimingUnavailable && (
        <FullWidthRow>
          <Callout variant='note' label={t('misc.note')}>
            {t('settings.cert-claiming-unavailable')}
          </Callout>
        </FullWidthRow>
      )}
      {currentCertifications.map(cert => (
        <Certification key={cert} certSlug={cert} t={t} />
      ))}
      <Spacer size='m' />
      <Element name='legacy-certifications'>
        <SectionHeader>{t('settings.headings.legacy-certs')}</SectionHeader>
      </Element>
      <LegacyFullStack {...props} />
      {legacyCertifications.map(cert => (
        <Certification key={cert} certSlug={cert} t={t} />
      ))}
      {showUpcomingChanges &&
        upcomingCertifications.map(cert => (
          <Certification key={cert} certSlug={cert} t={t} />
        ))}
      <ProjectModal
        {...{
          projectTitle,
          challengeFiles,
          solution: solution ?? undefined,
          isOpen
        }}
        handleSolutionModalHide={handleSolutionModalHide}
      />
      <ProjectPreviewModal
        challengeData={challengeData}
        previewTitle={projectTitle}
        closeText={t('buttons.close')}
      />
      <ExamResultsModal projectTitle={projectTitle} examResults={examResults} />
    </section>
  );
}

CertificationSettings.displayName = 'CertificationSettings';

export default connect(
  null,
  mapDispatchToProps
)(withTranslation()(CertificationSettings));
