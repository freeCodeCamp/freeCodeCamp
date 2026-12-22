import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { graphql, useStaticQuery } from 'gatsby';
import { BlockLabel } from '@freecodecamp/shared/config/blocks';
import { getLangCode } from '@freecodecamp/shared/config/i18n';
import {
  DEFAULT_CHALLENGE_XP,
  getChallengeXp,
  getDailyChallengeXp
} from '@freecodecamp/shared/utils/xp';
import envData from '../../config/env.json';
import {
  completedChallengesSelector,
  completedDailyCodingChallengesSelector
} from '../redux/selectors';
import type {
  CompletedChallenge,
  CompletedDailyCodingChallenge
} from '../redux/prop-types';

const { clientLocale } = envData;
const localeCode = getLangCode(clientLocale);

// Formats XP with the separators of the site's language, e.g. 1,250.
export function formatXp(xp: number): string {
  return xp.toLocaleString([localeCode, 'en-US']);
}

// The block labels that earn more than the default XP. The query in useXpMap
// can't use this list directly, so a test keeps the two in sync.
export const xpMapBlockLabels = [
  BlockLabel.lab,
  BlockLabel.quiz,
  BlockLabel.exam
];

interface XpChallengeNode {
  challenge: {
    id: string;
    blockLabel?: BlockLabel | null;
  };
}

// Only challenges worth more than the default are kept. Every other id gets
// DEFAULT_CHALLENGE_XP, which keeps the map small.
export function buildXpMap(nodes: XpChallengeNode[]): Map<string, number> {
  const xpMap = new Map<string, number>();
  for (const { challenge } of nodes) {
    const xp = getChallengeXp(challenge.blockLabel);
    if (xp !== DEFAULT_CHALLENGE_XP) xpMap.set(challenge.id, xp);
  }
  return xpMap;
}

export function getXpForChallengeId(
  xpMap: Map<string, number>,
  id: string
): number {
  return xpMap.get(id) ?? DEFAULT_CHALLENGE_XP;
}

export function useXpMap(): Map<string, number> {
  const {
    allChallengeNode: { nodes }
  }: { allChallengeNode: { nodes: XpChallengeNode[] } } = useStaticQuery(
    graphql`
      query XpChallengeNodes {
        allChallengeNode(
          filter: { challenge: { blockLabel: { in: ["lab", "quiz", "exam"] } } }
        ) {
          nodes {
            challenge {
              id
              blockLabel
            }
          }
        }
      }
    `
  );

  return useMemo(() => buildXpMap(nodes), [nodes]);
}

export function calculateXp(
  completedChallenges: Pick<CompletedChallenge, 'id'>[],
  completedDailyCodingChallenges: Pick<CompletedDailyCodingChallenge, 'id'>[],
  xpMap: Map<string, number>
): number {
  let xp = 0;
  for (const { id } of completedChallenges) {
    xp += getXpForChallengeId(xpMap, id);
  }
  return xp + completedDailyCodingChallenges.length * getDailyChallengeXp();
}

// Recalculates whenever a completion is added to the session user.
export function useXp(): number {
  const xpMap = useXpMap();
  const completedChallenges = useSelector(
    completedChallengesSelector
  ) as CompletedChallenge[];
  const completedDailyCodingChallenges = useSelector(
    completedDailyCodingChallengesSelector
  ) as CompletedDailyCodingChallenge[];

  return useMemo(
    () =>
      calculateXp(completedChallenges, completedDailyCodingChallenges, xpMap),
    [completedChallenges, completedDailyCodingChallenges, xpMap]
  );
}
