import { testSaga } from 'redux-saga-test-plan';
import { describe, expect, it, vi } from 'vitest';

vi.mock('nanoid', () => ({
  nanoid: () => 'flash-id'
}));

import { createFlashMessage } from '../../components/Flash/redux';
import {
  putUpdateMyClassroomMode,
  putUpdateMyExperience,
  putUpdateMyKeyboardShortcuts,
  putUpdateMyPortfolio,
  putUpdateMyProfileUI,
  putUpdateMyQuincyEmail,
  putUpdateMySocrates,
  putUpdateMySocials
} from '../../utils/ajax';
import {
  updateMyClassroomModeComplete,
  updateMyClassroomModeError,
  updateMyExperienceComplete,
  updateMyExperienceError,
  updateMyKeyboardShortcutsComplete,
  updateMyKeyboardShortcutsError,
  updateMyPortfolioComplete,
  updateMyPortfolioError,
  submitProfileUIComplete,
  submitProfileUIError,
  updateMyQuincyEmailComplete,
  updateMyQuincyEmailError,
  updateMySocratesComplete,
  updateMySocratesError,
  updateMySocialsComplete,
  updateMySocialsError
} from './actions';
import {
  submitProfileUISaga,
  updateMyClassroomModeSaga,
  updateMyExperienceSaga,
  updateMyKeyboardShortcutsSaga,
  updateMyPortfolioSaga,
  updateMyQuincyEmailSaga,
  updateMySocratesSaga,
  updateMySocialsSaga
} from './settings-sagas';

const update = { foo: 'bar' };
const okResponse = { data: { type: 'success', message: 'flash.updated' } };
const error = new Error('Network request failed');

// Each of these sagas follows the same call -> complete/flash -> catch -> error shape.
const cases = [
  {
    name: 'submitProfileUISaga',
    saga: submitProfileUISaga,
    action: putUpdateMyProfileUI,
    complete: submitProfileUIComplete,
    errorAction: submitProfileUIError,
    payload: { payload: update }
  },
  {
    name: 'updateMySocialsSaga',
    saga: updateMySocialsSaga,
    action: putUpdateMySocials,
    complete: updateMySocialsComplete,
    errorAction: updateMySocialsError,
    payload: { payload: update }
  },
  {
    name: 'updateMyKeyboardShortcutsSaga',
    saga: updateMyKeyboardShortcutsSaga,
    action: putUpdateMyKeyboardShortcuts,
    complete: updateMyKeyboardShortcutsComplete,
    errorAction: updateMyKeyboardShortcutsError,
    payload: { payload: update }
  },
  {
    name: 'updateMyClassroomModeSaga',
    saga: updateMyClassroomModeSaga,
    action: putUpdateMyClassroomMode,
    complete: updateMyClassroomModeComplete,
    errorAction: updateMyClassroomModeError,
    payload: { payload: update }
  },
  {
    name: 'updateMyQuincyEmailSaga',
    saga: updateMyQuincyEmailSaga,
    action: putUpdateMyQuincyEmail,
    complete: updateMyQuincyEmailComplete,
    errorAction: updateMyQuincyEmailError,
    payload: { payload: update }
  },
  {
    name: 'updateMySocratesSaga',
    saga: updateMySocratesSaga,
    action: putUpdateMySocrates,
    complete: updateMySocratesComplete,
    errorAction: updateMySocratesError,
    payload: { payload: update }
  },
  {
    name: 'updateMyPortfolioSaga',
    saga: updateMyPortfolioSaga,
    action: putUpdateMyPortfolio,
    complete: updateMyPortfolioComplete,
    errorAction: updateMyPortfolioError,
    payload: { payload: update }
  },
  {
    name: 'updateMyExperienceSaga',
    saga: updateMyExperienceSaga,
    action: putUpdateMyExperience,
    complete: updateMyExperienceComplete,
    errorAction: updateMyExperienceError,
    payload: { payload: update }
  }
];

describe.each(cases)(
  '$name',
  ({ saga, action, complete, errorAction, payload }) => {
    it('dispatches the complete action and a flash message on success', () => {
      expect(() => {
        testSaga(saga, payload)
          .next()
          .call(action, update)
          .next(okResponse)
          .put(complete({ ...okResponse.data, payload: update }))
          .next()
          .put(createFlashMessage({ ...okResponse.data }))
          .next()
          .isDone();
      }).not.toThrow();
    });

    it('dispatches the error action with the thrown error on failure', () => {
      expect(() => {
        testSaga(saga, payload)
          .next()
          .call(action, update)
          .throw(error)
          .put(errorAction(error))
          .next()
          .isDone();
      }).not.toThrow();
    });
  }
);
