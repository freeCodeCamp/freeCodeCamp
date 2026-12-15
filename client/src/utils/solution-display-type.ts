import type { CompletedChallenge } from '../redux/prop-types';
import { challengeTypes } from '@freecodecamp/shared/config/challenge-types';
import { Certification } from '@freecodecamp/shared/config/certification-settings';
import { hasProtocolRE } from '.';
import { certsToProjects } from '../../config/cert-and-project-map';

type DisplayType =
  | 'none'
  | 'showMultifileProjectSolution'
  | 'showUserCode'
  | 'showProjectAndGithubLinks'
  | 'showProjectLink'
  | 'showExamResults'
  | 'noSolutionToDisplay'
  | 'foundationalCSharpPass';

export const getSolutionDisplayType = ({
  id,
  solution,
  githubLink,
  challengeFiles,
  challengeType,
  examResults
}: CompletedChallenge): DisplayType => {
  if (challengeType === challengeTypes.examDownload)
    return 'noSolutionToDisplay';
  if (
    certsToProjects[Certification.FoundationalCSharp].some(
      ({ id: projectId }) => projectId === id
    )
  )
    return 'foundationalCSharpPass';
  if (examResults) return 'showExamResults';
  if (challengeFiles?.length)
    return challengeType === challengeTypes.multifileCertProject
      ? 'showMultifileProjectSolution'
      : 'showUserCode';
  if (!solution) return 'none';
  // Some of the user records still have JavaScript project solutions stored as
  // solution strings
  if (!hasProtocolRE.test(solution)) return 'showUserCode';
  if (hasProtocolRE.test(githubLink ?? '')) return 'showProjectAndGithubLinks';
  return 'showProjectLink';
};
