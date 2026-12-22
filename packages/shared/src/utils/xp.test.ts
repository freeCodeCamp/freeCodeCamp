import { describe, it, expect } from 'vitest';
import { BlockLabel } from '../config/blocks';
import {
  DAILY_CHALLENGE_XP,
  DEFAULT_CHALLENGE_XP,
  getChallengeXp,
  getDailyChallengeXp,
  getLevelProgress,
  getTotalXpForLevel
} from './xp';

describe('getChallengeXp', () => {
  it('returns the value for a block label', () => {
    expect(getChallengeXp(BlockLabel.lecture)).toBe(5);
    expect(getChallengeXp(BlockLabel.quiz)).toBe(25);
    expect(getChallengeXp(BlockLabel.lab)).toBe(100);
    expect(getChallengeXp(BlockLabel.exam)).toBe(500);
  });

  it('returns the default when there is no block label', () => {
    expect(getChallengeXp()).toBe(DEFAULT_CHALLENGE_XP);
    expect(getChallengeXp(null)).toBe(DEFAULT_CHALLENGE_XP);
  });

  it('returns the default for a block label without a value', () => {
    expect(getChallengeXp(BlockLabel.certProject)).toBe(DEFAULT_CHALLENGE_XP);
  });

  it('gives every block label a positive value', () => {
    for (const label of Object.values(BlockLabel)) {
      expect(getChallengeXp(label)).toBeGreaterThan(0);
    }
  });
});

describe('getDailyChallengeXp', () => {
  it('returns the daily challenge value', () => {
    expect(getDailyChallengeXp()).toBe(DAILY_CHALLENGE_XP);
  });
});

describe('getTotalXpForLevel', () => {
  it('returns the total XP needed to reach a level', () => {
    expect(getTotalXpForLevel(1)).toBe(0);
    expect(getTotalXpForLevel(2)).toBe(50);
    expect(getTotalXpForLevel(3)).toBe(150);
    expect(getTotalXpForLevel(4)).toBe(300);
    expect(getTotalXpForLevel(14)).toBe(4550);
  });
});

describe('getLevelProgress', () => {
  const getLevel = (xp: number) => getLevelProgress(xp).level;

  it('starts at level 1', () => {
    expect(getLevel(0)).toBe(1);
    expect(getLevel(45)).toBe(1);
  });

  it('levels up exactly at each threshold', () => {
    expect(getLevel(49)).toBe(1);
    expect(getLevel(50)).toBe(2);
    expect(getLevel(149)).toBe(2);
    expect(getLevel(150)).toBe(3);
  });

  it('matches getTotalXpForLevel for high levels', () => {
    for (let level = 1; level <= 100; level++) {
      const xp = getTotalXpForLevel(level);
      expect(getLevel(xp)).toBe(level);
      expect(getLevel(xp - 1)).toBe(Math.max(level - 1, 1));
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
