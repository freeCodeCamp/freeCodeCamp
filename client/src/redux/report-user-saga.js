import { navigate } from 'gatsby';
import { call, put, takeEvery } from 'redux-saga/effects';

import { createFlashMessage } from '../components/Flash/redux';
import { FlashMessages } from '../components/Flash/redux/flash-messages';
import { postReportUser } from '../utils/ajax';
import { reportUserComplete, reportUserError } from './actions';

export function* reportUserSaga({ payload }) {
  try {
    const { response, data } = yield call(postReportUser, payload);

    if (!response.ok) {
      yield put(
        reportUserError(
          new Error(`HTTP Error: ${response.status} ${response.statusText}`)
        )
      );
      yield put(
        createFlashMessage({
          type: 'danger',
          message: (data && data.message) || FlashMessages.ReportError
        })
      );
      return;
    }

    yield put(reportUserComplete());
    yield put(createFlashMessage(data));
  } catch (e) {
    yield put(reportUserError(e));
    yield put(
      createFlashMessage({
        type: 'danger',
        message: FlashMessages.ReportError
      })
    );
  }
}

function* acceptCompleteSaga() {
  yield call(navigate, '/learn');
}

export function createReportUserSaga(types) {
  return [
    takeEvery(types.reportUser, reportUserSaga),
    takeEvery(types.reportUserComplete, acceptCompleteSaga)
  ];
}
