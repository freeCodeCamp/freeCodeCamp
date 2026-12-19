import { createEpicMiddleware } from 'redux-observable';
import createSagaMiddleware from 'redux-saga';
import { configureStore } from '@reduxjs/toolkit';

import {
  actionTypes as challengeActionTypes,
  ns as challengeNameSpace
} from '../templates/Challenges/redux/action-types';
import { isBrowser } from '../../utils';
import {
  examAttempts,
  examEnvironmentAuthorizationTokenApi
} from '../utils/ajax';
import rootEpic from './root-epic';
import rootReducer from './root-reducer';
import rootSaga from './root-saga';

declare const module: {
  hot?: {
    accept: (path: string, callback: () => void) => void;
  };
};

const portalWindowPath = `${challengeNameSpace}.portalWindow`;

export const createStore = (preloadedState = {}) => {
  const clientSide = isBrowser();
  const sagaMiddleware = createSagaMiddleware({
    context: {
      document: clientSide ? document : {}
    }
  });
  const epicMiddleware = createEpicMiddleware({
    dependencies: {
      window: clientSide ? window : {},
      location: clientSide ? window.location : {},
      document: clientSide ? document : {}
    }
  });

  const store = configureStore({
    // @ts-expect-error RTK uses unknown, Redux uses any
    reducer: rootReducer,
    // @ts-expect-error RTK uses unknown, Redux uses any
    middleware: getDefaultMiddleware => {
      return getDefaultMiddleware({
        immutableCheck: {
          ignoredPaths: [portalWindowPath]
        },
        serializableCheck: {
          ignoredActions: [challengeActionTypes.storePortalWindow],
          ignoredPaths: [portalWindowPath]
        }
      })
        .concat(examAttempts.middleware)
        .concat(examEnvironmentAuthorizationTokenApi.middleware)
        .concat(sagaMiddleware)
        .concat(epicMiddleware);
    },
    preloadedState
  });
  sagaMiddleware.run(rootSaga);
  epicMiddleware.run(rootEpic);

  if (module.hot) {
    // Enable Webpack hot module replacement for reducers
    module.hot.accept('./root-reducer', () => {
      // oxlint-disable-next-line typescript/no-unsafe-assignment, typescript/no-require-imports
      const nextRootReducer = require('./root-reducer');
      // oxlint-disable-next-line typescript/no-unsafe-argument
      store.replaceReducer(nextRootReducer);
    });
  }
  return store;
};
