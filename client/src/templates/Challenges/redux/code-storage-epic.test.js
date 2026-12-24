import { ActionsObservable, StateObservable } from 'redux-observable';
import { Subject } from 'rxjs';
import { toArray } from 'rxjs/operators';
import store from 'store';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { actionTypes } from './action-types';
import codeStorageEpic from './code-storage-epic';

vi.mock('../../../analytics');

const challengeId = '587d78af367417b2b2512b03';
const savedAtKey = `${challengeId}-savedAt`;

const makeFile = contents => ({
  contents,
  ext: 'html',
  name: 'index',
  fileKey: 'indexhtml',
  history: ['index.html']
});

const runEpic = async (action, savedChallenges = []) => {
  const action$ = ActionsObservable.of(action);
  const state$ = new StateObservable(new Subject(), {
    app: { user: { sessionUser: { savedChallenges } } },
    challenge: {
      challengeFiles: [makeFile('seed code')],
      challengeMeta: { id: challengeId, challengeType: 0, title: 'Survey Form' }
    }
  });
  return codeStorageEpic(action$, state$).pipe(toArray()).toPromise();
};

const loadCode = savedChallenges =>
  runEpic(
    { type: actionTypes.challengeMounted, payload: challengeId },
    savedChallenges
  );

const dbSave = (contents, lastSavedDate) => ({
  id: challengeId,
  lastSavedDate,
  challengeFiles: contents ? [makeFile(contents)] : []
});

const keepsDbCode = [
  { type: actionTypes.noStoredCodeFound, payload: undefined }
];

const loadsLocalCode = [
  {
    type: actionTypes.updateFile,
    payload: expect.objectContaining({ contents: 'local code' })
  }
];

afterEach(() => {
  store.clearAll();
});

describe('saving code', () => {
  it('stores a timestamp with the code', async () => {
    await runEpic({ type: actionTypes.executeChallenge });

    expect(store.get(challengeId)).toEqual([makeFile('seed code')]);
    expect(store.get(savedAtKey)).toEqual(expect.any(Number));
  });
});

describe('loading saved code', () => {
  it('keeps the db code when it is newer than the local code', async () => {
    store.set(challengeId, [makeFile('local code')]);
    store.set(savedAtKey, 1000);

    expect(await loadCode([dbSave('db code', 2000)])).toEqual(keepsDbCode);
  });

  it('loads the local code when it is newer than the db code', async () => {
    store.set(challengeId, [makeFile('local code')]);
    store.set(savedAtKey, 2000);

    expect(await loadCode([dbSave('db code', 1000)])).toEqual(loadsLocalCode);
  });

  it('keeps the db code when the local code has no timestamp', async () => {
    store.set(challengeId, [makeFile('local code')]);

    expect(await loadCode([dbSave('db code', 1000)])).toEqual(keepsDbCode);
  });

  it('loads the local code when the db save has no files', async () => {
    store.set(challengeId, [makeFile('local code')]);
    store.set(savedAtKey, 1000);

    expect(await loadCode([dbSave(null, 2000)])).toEqual(loadsLocalCode);
  });
});
