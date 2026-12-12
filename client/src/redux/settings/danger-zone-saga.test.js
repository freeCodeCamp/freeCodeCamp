import { navigate } from 'gatsby';
import { testSaga } from 'redux-saga-test-plan';
import { describe, expect, it, vi } from 'vitest';

vi.mock('nanoid', () => ({
  nanoid: () => 'flash-id'
}));

import { createFlashMessage } from '../../components/Flash/redux';
import { FlashMessages } from '../../components/Flash/redux/flash-messages';
import { postDeleteAccount, postResetProgress } from '../../utils/ajax';
import { actionTypes as appTypes } from '../action-types';
import { fetchUser, hardGoTo } from '../actions';
import { userIdSelector } from '../selectors';
import { deleteAccountError, resetProgressError } from './actions';
import { deleteAccountSaga, resetProgressSaga } from './danger-zone-saga';

const okResponse = { response: { ok: true, status: 200, statusText: 'OK' } };
const failedResponse = {
  response: { ok: false, status: 500, statusText: 'Internal Server Error' }
};

describe('deleteAccountSaga', () => {
  const userId = '5fa2db00a25c1c1fa49ce067';

  it('redirects to learn after deleting the account', () => {
    expect(() => {
      testSaga(deleteAccountSaga)
        .next()
        .select(userIdSelector)
        .next(userId)
        .call(postDeleteAccount, userId)
        .next(okResponse)
        .put(
          createFlashMessage({
            type: 'info',
            message: FlashMessages.AccountDeleted
          })
        )
        .next()
        .put(hardGoTo('/learn'))
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('should report an error when the server rejects the request', () => {
    expect(() => {
      testSaga(deleteAccountSaga)
        .next()
        .select(userIdSelector)
        .next(userId)
        .call(postDeleteAccount, userId)
        .next(failedResponse)
        .put(
          deleteAccountError(new Error('HTTP Error: 500 Internal Server Error'))
        )
        .next()
        .isDone();
    }).not.toThrow();
  });
});

describe('resetProgressSaga', () => {
  it('should refresh the user and navigate after resetting progress', () => {
    expect(() => {
      testSaga(resetProgressSaga)
        .next()
        .call(postResetProgress)
        .next(okResponse)
        .put(
          createFlashMessage({
            type: 'info',
            message: FlashMessages.ProgressReset
          })
        )
        .next()
        .put(fetchUser())
        .next()
        .take(appTypes.fetchUserComplete)
        .next()
        .call(navigate, '/')
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('should report an error when the server rejects the request', () => {
    expect(() => {
      testSaga(resetProgressSaga)
        .next()
        .call(postResetProgress)
        .next(failedResponse)
        .put(
          resetProgressError(new Error('HTTP Error: 500 Internal Server Error'))
        )
        .next()
        .isDone();
    }).not.toThrow();
  });
});
