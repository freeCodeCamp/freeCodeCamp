import { testSaga } from 'redux-saga-test-plan';
import { describe, expect, it, vi } from 'vitest';

vi.mock('nanoid', () => ({
  nanoid: () => 'flash-id'
}));

import {
  putUpdateMyClassroomMode,
  putUpdateMyKeyboardShortcuts,
  putUpdateMyPortfolio,
  putUpdateMyProfileUI,
  putUpdateMyQuincyEmail,
  putUpdateMySocrates,
  putUpdateMySocials
} from '../../utils/ajax';
import {
  submitProfileUIError,
  updateMyClassroomModeError,
  updateMyKeyboardShortcutsError,
  updateMyPortfolioError,
  updateMyQuincyEmailError,
  updateMySocratesError,
  updateMySocialsError
} from './actions';
import {
  submitProfileUISaga,
  updateMyClassroomModeSaga,
  updateMyKeyboardShortcutsSaga,
  updateMyPortfolioSaga,
  updateMyQuincyEmailSaga,
  updateMySocratesSaga,
  updateMySocialsSaga
} from './settings-sagas';

const error = new Error('Network Error');

// Regression tests for the settings sagas silently dropping errors:
// the catch blocks must dispatch the invoked error action with the
// caught error, not the bare action creator function.
describe('settings sagas error handling', () => {
  it('submitProfileUISaga dispatches submitProfileUIError with the error', () => {
    const payload = { isLocked: true };
    expect(() => {
      testSaga(submitProfileUISaga, { payload })
        .next()
        .call(putUpdateMyProfileUI, payload)
        .throw(error)
        .put(submitProfileUIError(error))
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('updateMySocialsSaga dispatches updateMySocialsError with the error', () => {
    const update = { githubProfile: 'https://github.com/test' };
    expect(() => {
      testSaga(updateMySocialsSaga, { payload: update })
        .next()
        .call(putUpdateMySocials, update)
        .throw(error)
        .put(updateMySocialsError(error))
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('updateMyKeyboardShortcutsSaga dispatches updateMyKeyboardShortcutsError with the error', () => {
    const update = { keyboardShortcuts: true };
    expect(() => {
      testSaga(updateMyKeyboardShortcutsSaga, { payload: update })
        .next()
        .call(putUpdateMyKeyboardShortcuts, update)
        .throw(error)
        .put(updateMyKeyboardShortcutsError(error))
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('updateMyClassroomModeSaga dispatches updateMyClassroomModeError with the error', () => {
    const update = { isClassroomAccount: true };
    expect(() => {
      testSaga(updateMyClassroomModeSaga, { payload: update })
        .next()
        .call(putUpdateMyClassroomMode, update)
        .throw(error)
        .put(updateMyClassroomModeError(error))
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('updateMyQuincyEmailSaga dispatches updateMyQuincyEmailError with the error', () => {
    const update = { sendQuincyEmail: true };
    expect(() => {
      testSaga(updateMyQuincyEmailSaga, { payload: update })
        .next()
        .call(putUpdateMyQuincyEmail, update)
        .throw(error)
        .put(updateMyQuincyEmailError(error))
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('updateMySocratesSaga dispatches updateMySocratesError with the error', () => {
    const update = { socrates: true };
    expect(() => {
      testSaga(updateMySocratesSaga, { payload: update })
        .next()
        .call(putUpdateMySocrates, update)
        .throw(error)
        .put(updateMySocratesError(error))
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('updateMyPortfolioSaga dispatches updateMyPortfolioError with the error', () => {
    const update = { portfolio: [] };
    expect(() => {
      testSaga(updateMyPortfolioSaga, { payload: update })
        .next()
        .call(putUpdateMyPortfolio, update)
        .throw(error)
        .put(updateMyPortfolioError(error))
        .next()
        .isDone();
    }).not.toThrow();
  });
});
