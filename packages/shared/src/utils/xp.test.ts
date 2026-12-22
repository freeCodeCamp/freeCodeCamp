import { describe, it, expect } from 'vitest';
import { BlockLabel } from '../config/blocks';
import {
  DEFAULT_CHALLENGE_XP,
  getChallengeXp,
  getLevelProgress,
  getTotalXpForLevel
} from './xp';

describe('getChallengeXp', () => {
  it('returns the value for a block label', () => {
    expect(getChallengeXp(BlockLabel.quiz)).toBe(25);
    expect(getChallengeXp(BlockLabel.lab)).toBe(100);
    expect(getChallengeXp(BlockLabel.exam)).toBe(500);
  });

  it('returns the default for other block labels and no block label', () => {
    expect(getChallengeXp(BlockLabel.lecture)).toBe(DEFAULT_CHALLENGE_XP);
    expect(getChallengeXp(null)).toBe(DEFAULT_CHALLENGE_XP);
    expect(getChallengeXp()).toBe(DEFAULT_CHALLENGE_XP);
  });
});

describe('getLevelProgress', () => {
  it('levels up exactly at the XP needed for each level', () => {
    for (let level = 1; level <= 100; level++) {
      const xp = getTotalXpForLevel(level);
      expect(getLevelProgress(xp).level).toBe(level);
      expect(getLevelProgress(xp - 1).level).toBe(Math.max(level - 1, 1));
    }
  });

  it('returns the progress towards the next level', () => {
    expect(getLevelProgress(0)).toEqual({
      level: 1,
      xpIntoLevel: 0,
      xpForNextLevel: 50
    });
    expect(getLevelProgress(175)).toEqual({
      level: 3,
      xpIntoLevel: 25,
      xpForNextLevel: 150
    });
  });
});
