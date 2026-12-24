import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { graphql, useStaticQuery } from 'gatsby';
import { BlockLabel } from '@freecodecamp/shared/config/blocks';
import { getLangCode } from '@freecodecamp/shared/config/i18n';
import envData from '../../config/env.json';
import {
  completedChallengesSelector,
  completedDailyCodingChallengesSelector
} from '../redux/selectors';
import type {
  CompletedChallenge,
  CompletedDailyCodingChallenge
} from '../redux/prop-types';

// XP is calculated from completedChallenges. So changing these values
// updates everyone's XP. Avoid lowering them, or users will see their
// XP go down.
export const DEFAULT_CHALLENGE_XP = 5;
export const DAILY_CHALLENGE_XP = 15;

// Everything else gets the default.
const xpByBlockLabel: Partial<Record<BlockLabel, number>> = {
  [BlockLabel.quiz]: 25,
  [BlockLabel.lab]: 100
};

export function getChallengeXp(blockLabel?: BlockLabel | null): number {
  if (!blockLabel) return DEFAULT_CHALLENGE_XP;
  return xpByBlockLabel[blockLabel] ?? DEFAULT_CHALLENGE_XP;
}

// Each level costs 50 XP more than the one before: level 2 needs 50 XP total,
// level 3 needs 150, etc.
const LEVEL_XP_STEP = 50;

export function getTotalXpForLevel(level: number): number {
  return (LEVEL_XP_STEP / 2) * level * (level - 1);
}

export function getLevelProgress(xp: number): {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
} {
  let level = 1;
  while (getTotalXpForLevel(level + 1) <= xp) level++;
  return {
    level,
    xpIntoLevel: xp - getTotalXpForLevel(level),
    xpForNextLevel: getTotalXpForLevel(level + 1) - getTotalXpForLevel(level)
  };
}

const { clientLocale } = envData;
const localeCode = getLangCode(clientLocale);

export function formatXp(xp: number): string {
  return xp.toLocaleString([localeCode, 'en-US']);
}

// The block labels that earn more than the default XP. The query in useXpMap
// can't use this list directly, so a test keeps the two in sync.
export const xpMapBlockLabels = [BlockLabel.lab, BlockLabel.quiz];

interface XpChallengeNode {
  challenge: {
    id: string;
    blockLabel?: BlockLabel | null;
  };
}

// Only challenges worth more than the default are kept. Every other id gets
// the default, which keeps the map small.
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
          filter: { challenge: { blockLabel: { in: ["lab", "quiz"] } } }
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
  return xp + completedDailyCodingChallenges.length * DAILY_CHALLENGE_XP;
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
