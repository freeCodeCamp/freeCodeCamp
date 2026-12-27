import { testSaga } from 'redux-saga-test-plan';
import { describe, expect, it, vi } from 'vitest';

vi.mock('gatsby', () => ({ navigate: vi.fn() }));
vi.mock('nanoid', () => ({ nanoid: () => 'test-id' }));

import { createFlashMessage } from '../components/Flash/redux';
import { FlashMessages } from '../components/Flash/redux/flash-messages';
import { postReportUser } from '../utils/ajax';
import { reportUserComplete, reportUserError } from './actions';
import { reportUserSaga } from './report-user-saga';

const payload = { username: 'camper', reportDescription: 'Abuse' };
const okResponse = {
  response: { ok: true, status: 200, statusText: 'OK' },
  data: {
    type: 'info',
    message: FlashMessages.ReportSent,
    variables: { email: 'camper@example.com' }
  }
};
const failedResponse = {
  response: { ok: false, status: 500, statusText: 'Internal Server Error' },
  data: { type: 'danger', message: FlashMessages.GenericError }
};

describe('reportUserSaga', () => {
  it('completes and shows a flash message after a successful report', () => {
    expect(() => {
      testSaga(reportUserSaga, { payload })
        .next()
        .call(postReportUser, payload)
        .next(okResponse)
        .put(reportUserComplete())
        .next()
        .put(createFlashMessage(okResponse.data))
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('shows the error flash and does not navigate away when the server rejects the report', () => {
    expect(() => {
      testSaga(reportUserSaga, { payload })
        .next()
        .call(postReportUser, payload)
        .next(failedResponse)
        .put(reportUserError(new Error('HTTP Error: 500 Internal Server Error')))
        .next()
        .put(createFlashMessage(failedResponse.data))
        .next()
        .isDone();
    }).not.toThrow();
  });

  it('shows an error flash when the network request throws', () => {
    const error = new Error('Network error');
    expect(() => {
      testSaga(reportUserSaga, { payload })
        .next()
        .call(postReportUser, payload)
        .throw(error)
        .put(reportUserError(error))
        .next()
        .put(
          createFlashMessage({
            type: 'danger',
            message: FlashMessages.ReportError
          })
        )
        .next()
        .isDone();
    }).not.toThrow();
  });
});
