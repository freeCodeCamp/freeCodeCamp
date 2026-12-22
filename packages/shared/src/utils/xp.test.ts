import { describe, it, expect } from 'vitest';
import { BlockLabel } from '../config/blocks';
import {
  DAILY_CHALLENGE_XP,
  DEFAULT_CHALLENGE_XP,
  getChallengeXp,
  getDailyChallengeXp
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
