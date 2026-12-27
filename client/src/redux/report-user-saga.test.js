import { testSaga } from 'redux-saga-test-plan';
import { describe, expect, it, vi } from 'vitest';

vi.mock('nanoid', () => ({
  nanoid: () => 'flash-id'
}));

import { createFlashMessage } from '../components/Flash/redux';
import { postReportUser } from '../utils/ajax';
import { reportUserComplete, reportUserError } from './actions';
import { reportUserSaga } from './report-user-saga';

const payload = { username: 'someone', reportDescription: 'spam' };
const successData = { type: 'success', message: 'flash.report-success' };
const okResponse = {
  response: { ok: true, status: 200, statusText: 'OK' },
  data: successData
};
const failedResponse = {
  response: { ok: false, status: 500, statusText: 'Internal Server Error' },
  data: { type: 'danger', message: 'flash.generic-error' }
};

describe('reportUserSaga', () => {
  it('reports completion and shows the server message on success', () => {
    expect(() => {
      testSaga(reportUserSaga, { payload })
        .next()
        .call(postReportUser, payload)
        .next(okResponse)
        .put(reportUserComplete())
        .next()
        .put(createFlashMessage(successData))
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('does not complete the report when the server rejects the request', () => {
    expect(() => {
      testSaga(reportUserSaga, { payload })
        .next()
        .call(postReportUser, payload)
        .next(failedResponse)
        .put(
          reportUserError(new Error('HTTP Error: 500 Internal Server Error'))
        )
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('reports an error when the request throws', () => {
    const err = new Error('network');
    expect(() => {
      testSaga(reportUserSaga, { payload })
        .next()
        .call(postReportUser, payload)
        .throw(err)
        .put(reportUserError(err))
        .next()
        .isDone();
    }).not.toThrow();
  });
});
