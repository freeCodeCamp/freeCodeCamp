import { describe, expect, test } from 'vitest';

import type { NormalizedChallenge } from '../../utils/normalize.js';
import { hideCertificationFlags, removeExamResults } from './user.js';

const flags = {
  isCheater: false,
  isHonest: true,
  keyboardShortcuts: true,
  isClassroomAccount: false,
  isRespWebDesignCertV9: true,
  isJavascriptCertV9: true,
  is2018FullStackCert: true,
  isFoundationalCSharpCertV8: true
};

describe('hideCertificationFlags', () => {
  test('returns the flags unchanged if showCerts is true', () => {
    expect(hideCertificationFlags(flags, true)).toEqual(flags);
  });

  test('sets every certification flag to false if showCerts is false', () => {
    expect(hideCertificationFlags(flags, false)).toEqual({
      ...flags,
      isRespWebDesignCertV9: false,
      isJavascriptCertV9: false,
      is2018FullStackCert: false,
      isFoundationalCSharpCertV8: false
    });
  });

  test('does not change flags that are not certifications', () => {
    const hidden = hideCertificationFlags(flags, false);
    expect(hidden.isHonest).toBe(true);
    expect(hidden.keyboardShortcuts).toBe(true);
  });
});

describe('removeExamResults', () => {
  test('removes examResults and keeps the other fields', () => {
    const challenge = {
      id: '647e22d18acb466c97ccbef8',
      completedDate: 1693203020965,
      challengeType: 17,
      examResults: {
        numberOfCorrectAnswers: 65,
        numberOfQuestionsInExam: 80,
        percentCorrect: 81.3,
        passingPercent: 70,
        passed: true,
        examTimeInSeconds: 622
      }
    };
    expect(removeExamResults(challenge)).toEqual({
      id: '647e22d18acb466c97ccbef8',
      completedDate: 1693203020965,
      challengeType: 17
    });
  });

  test('leaves challenges without examResults unchanged', () => {
    const challenge: NormalizedChallenge = {
      id: 'abc',
      completedDate: 1,
      challengeType: 0,
      files: []
    };
    expect(removeExamResults(challenge)).toEqual(challenge);
  });
});
