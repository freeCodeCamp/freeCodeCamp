import { testSaga } from 'redux-saga-test-plan';
import store from 'store';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('nanoid', () => ({
  nanoid: () => 'flash-id'
}));

import {
  putUpdateMyClassroomMode,
  putUpdateMyExperience,
  putUpdateMyHonesty,
  putUpdateMyKeyboardShortcuts,
  putUpdateMyPortfolio,
  putUpdateMyProfileUI,
  putUpdateMyQuincyEmail,
  putUpdateMySocrates,
  putUpdateMySocials
} from '../../utils/ajax';
import {
  resetMyEditorLayoutError,
  submitProfileUIError,
  updateMyClassroomModeError,
  updateMyExperienceError,
  updateMyHonestyError,
  updateMyKeyboardShortcutsError,
  updateMyPortfolioError,
  updateMyQuincyEmailError,
  updateMySocialsError,
  updateMySocratesError,
  updateMySoundError
} from './actions';
import {
  resetMyEditorLayoutSaga,
  submitProfileUISaga,
  updateMyClassroomModeSaga,
  updateMyExperienceSaga,
  updateMyHonestySaga,
  updateMyKeyboardShortcutsSaga,
  updateMyPortfolioSaga,
  updateMyQuincyEmailSaga,
  updateMySocialsSaga,
  updateMySocratesSaga,
  updateMySoundSaga
} from './settings-sagas';

describe('settings-sagas error handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const apiSagas = [
    {
      name: 'submitProfileUISaga',
      saga: submitProfileUISaga,
      api: putUpdateMyProfileUI,
      errorAction: submitProfileUIError,
      payload: { isLocked: true }
    },
    {
      name: 'updateMySocialsSaga',
      saga: updateMySocialsSaga,
      api: putUpdateMySocials,
      errorAction: updateMySocialsError,
      payload: { githubProfile: 'https://github.com/test' }
    },
    {
      name: 'updateMyKeyboardShortcutsSaga',
      saga: updateMyKeyboardShortcutsSaga,
      api: putUpdateMyKeyboardShortcuts,
      errorAction: updateMyKeyboardShortcutsError,
      payload: { keyboardShortcuts: true }
    },
    {
      name: 'updateMyClassroomModeSaga',
      saga: updateMyClassroomModeSaga,
      api: putUpdateMyClassroomMode,
      errorAction: updateMyClassroomModeError,
      payload: { isClassroomMode: true }
    },
    {
      name: 'updateMyHonestySaga',
      saga: updateMyHonestySaga,
      api: putUpdateMyHonesty,
      errorAction: updateMyHonestyError,
      payload: { isHonest: true }
    },
    {
      name: 'updateMyQuincyEmailSaga',
      saga: updateMyQuincyEmailSaga,
      api: putUpdateMyQuincyEmail,
      errorAction: updateMyQuincyEmailError,
      payload: { sendQuincyEmail: true }
    },
    {
      name: 'updateMySocratesSaga',
      saga: updateMySocratesSaga,
      api: putUpdateMySocrates,
      errorAction: updateMySocratesError,
      payload: { socrates: true }
    },
    {
      name: 'updateMyPortfolioSaga',
      saga: updateMyPortfolioSaga,
      api: putUpdateMyPortfolio,
      errorAction: updateMyPortfolioError,
      payload: { portfolio: [] }
    },
    {
      name: 'updateMyExperienceSaga',
      saga: updateMyExperienceSaga,
      api: putUpdateMyExperience,
      errorAction: updateMyExperienceError,
      payload: { experience: [] }
    }
  ];

  it.each(apiSagas)(
    '$name dispatches invoked error action on API failure',
    ({ saga, api, errorAction, payload }) => {
      const error = new Error('Network failure');

      expect(() => {
        testSaga(saga, { payload })
          .next()
          .call(api, payload)
          .throw(error)
          .put(errorAction(error))
          .next()
          .isDone();
      }).not.toThrow();
    }
  );

  it('updateMySoundSaga dispatches invoked error action on store failure', () => {
    const error = new Error('Storage failure');
    vi.spyOn(store, 'set').mockImplementationOnce(() => {
      throw error;
    });

    expect(() => {
      testSaga(updateMySoundSaga, { payload: { sound: true } })
        .next()
        .put(updateMySoundError(error))
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('resetMyEditorLayoutSaga dispatches invoked error action on store failure', () => {
    const error = new Error('Storage failure');
    vi.spyOn(store, 'get').mockReturnValueOnce({ editor: true });
    vi.spyOn(store, 'remove').mockImplementationOnce(() => {
      throw error;
    });

    expect(() => {
      testSaga(resetMyEditorLayoutSaga)
        .next()
        .put(resetMyEditorLayoutError(error))
        .next()
        .isDone();
    }).not.toThrow();
  });
});
