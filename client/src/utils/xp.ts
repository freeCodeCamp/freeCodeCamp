import { useMemo } from 'react';
import { graphql, useStaticQuery } from 'gatsby';
import { BlockLabel } from '@freecodecamp/shared/config/blocks';
import {
  DEFAULT_CHALLENGE_XP,
  getChallengeXp
} from '@freecodecamp/shared/utils/xp';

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
