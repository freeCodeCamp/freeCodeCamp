// The matcher implementations and serializer are the installed Vitest versions.
export function createAssertions({
  chai,
  api,
  SnapshotClient,
  NodeSnapshotEnvironment,
  current
}) {
  class ReadOnlySnapshots extends NodeSnapshotEnvironment {
    async saveSnapshotFile() {
      throw new Error('Snapshot writes are forbidden');
    }
    async removeSnapshotFile() {
      throw new Error('Snapshot removal is forbidden');
    }
    async prepareDirectory() {
      throw new Error('Snapshot directory creation is forbidden');
    }
  }
  const snapshots = new SnapshotClient({
    isEqual: (a, b) =>
      api.equals(a, b, [api.iterableEquality, api.subsetEquality])
  });
  const snapshotPlugin = (chai, utils) => {
    utils.addMethod(
      chai.Assertion.prototype,
      'toMatchSnapshot',
      function (message) {
        if (
          arguments.length > 1 ||
          (message !== undefined && typeof message !== 'string')
        )
          throw new Error('Unsupported snapshot properties');
        if (utils.flag(this, 'negate'))
          throw new Error('Negated snapshots are unsupported');
        const task = current();
        if (!task) throw new Error('Snapshot outside test');
        snapshots.assert({
          received: utils.flag(this, 'object'),
          filepath: task.file.filepath,
          name: task.fullTestName,
          testId: task.id,
          message,
          error: new Error(),
          assertionName: 'toMatchSnapshot'
        });
      }
    );
  };
  chai.use(api.JestExtend);
  chai.use(api.JestChaiExpect);
  chai.use(api.ChaiStyleAssertions);
  chai.use(snapshotPlugin);
  chai.use(api.JestAsymmetricMatchers);
  const expect = (value, message) => {
    api.setState(
      { assertionCalls: api.getState(expect).assertionCalls + 1 },
      expect
    );
    const assertion = chai.expect(value, message);
    return current() ? assertion.withTest(current()) : assertion;
  };
  Object.assign(
    expect,
    chai.expect,
    globalThis[api.ASYMMETRIC_MATCHERS_OBJECT]
  );
  expect.getState = () => api.getState(expect);
  expect.setState = state => api.setState(state, expect);
  expect.assert = chai.assert;
  expect.extend = matchers => chai.expect.extend(expect, matchers);
  expect.addEqualityTesters = api.addCustomEqualityTesters;
  expect.unreachable = message =>
    chai.assert.fail(
      `expected${message ? ` "${message}" ` : ' '}not to be reached`
    );
  expect.assertions = expected =>
    expect.setState({
      expectedAssertionsNumber: expected,
      expectedAssertionsNumberErrorGen: () =>
        new Error(
          `expected number of assertions to be ${expected}, but got ${expect.getState().assertionCalls}`
        )
    });
  expect.hasAssertions = () =>
    expect.setState({
      isExpectingAssertions: true,
      isExpectingAssertionsError: new Error(
        'expected any number of assertion, but got none'
      )
    });
  function reset(task) {
    expect.setState({
      assertionCalls: 0,
      isExpectingAssertions: false,
      isExpectingAssertionsError: null,
      expectedAssertionsNumber: null,
      expectedAssertionsNumberErrorGen: null,
      currentTestName: task?.fullTestName ?? '',
      testPath: task?.file?.filepath,
      snapshotState: task
        ? snapshots.getSnapshotState(task.file.filepath)
        : undefined
    });
    if (task) snapshots.clearTest(task.file.filepath, task.id);
  }
  reset();
  expect.extend(api.customMatchers);
  Object.defineProperty(globalThis, api.GLOBAL_EXPECT, {
    value: expect,
    writable: true,
    configurable: true
  });
  return {
    expect,
    reset,
    validate() {
      const s = expect.getState();
      if (
        s.expectedAssertionsNumber !== null &&
        s.assertionCalls !== s.expectedAssertionsNumber
      )
        throw s.expectedAssertionsNumberErrorGen();
      if (s.isExpectingAssertions && s.assertionCalls === 0)
        throw s.isExpectingAssertionsError;
      return s.assertionCalls;
    },
    setup: filepath =>
      snapshots.setup(filepath, {
        updateSnapshot: 'none',
        snapshotEnvironment: new ReadOnlySnapshots(),
        snapshotFormat: { escapeString: false, printBasicPrototype: false }
      }),
    async finish(filepath) {
      const result = await snapshots.finish(filepath);
      if (
        result.added ||
        result.unmatched ||
        result.updated ||
        result.unchecked ||
        result.fileDeleted
      ) {
        throw new Error(`Snapshot parity failure: ${JSON.stringify(result)}`);
      }
      return result;
    }
  };
}
