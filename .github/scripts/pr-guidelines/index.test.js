'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const run = require('./index.js');

const TICKED_BODY = `Checklist:

- [x] I have read and followed the [contribution guidelines](https://contribute.freecodecamp.org).
- [x] I have read and followed the [how to open a pull request guide](https://contribute.freecodecamp.org/how-to-open-a-pull-request/).
- [x] My pull request targets the \`main\` branch of freeCodeCamp.
- [ ] I have tested these changes either locally on my machine, or GitHub Codespaces.`;

const makeContext = ({
  action = 'opened',
  login = 'contributor',
  headRef = 'fix-typo',
  title = 'fix: correct a typo',
  body = TICKED_BODY
} = {}) => ({
  repo: { owner: 'freeCodeCamp', repo: 'freeCodeCamp' },
  issue: { owner: 'freeCodeCamp', repo: 'freeCodeCamp', number: 7 },
  payload: {
    action,
    pull_request: {
      number: 7,
      title,
      body,
      head: { ref: headRef },
      user: { login }
    }
  }
});

const commit = name => ({
  commit: { committer: { name }, message: 'update the file' }
});

const makeGithub = ({ commits = [] } = {}) => {
  const calls = [];
  const record = name => async args => {
    calls.push({ name, args });
    return { data: {} };
  };
  const listCommits = async () => ({ data: commits.slice(0, 30) });
  return {
    calls,
    paginate: async (method, args) => {
      assert.equal(method, listCommits);
      calls.push({ name: 'paginate', args });
      return commits;
    },
    rest: {
      pulls: { listCommits, update: record('pulls.update') },
      issues: {
        addLabels: record('issues.addLabels'),
        createComment: record('issues.createComment'),
        removeLabel: record('issues.removeLabel')
      }
    }
  };
};

const makeMembers = ({ teams = [], error } = {}) => ({
  rest: {
    teams: {
      getMembershipForUserInOrg: async ({ team_slug }) => {
        if (error) throw error;
        if (teams.includes(team_slug)) return { data: { state: 'active' } };
        throw Object.assign(new Error('Not Found'), { status: 404 });
      }
    }
  }
});

const makeCore = () => {
  const core = { failed: null };
  core.setFailed = message => {
    core.failed = message;
  };
  core.info = () => {};
  return core;
};

const runWith = async ({
  context = makeContext(),
  github = makeGithub(),
  members = makeMembers(),
  membersToken = 'token'
} = {}) => {
  const core = makeCore();
  await run({
    github,
    context,
    core,
    getOctokit: () => members,
    membersToken
  });
  const named = name => github.calls.filter(call => call.name === name);
  return { core, named, calls: github.calls };
};

test('allow-listed authors skip the checks', async () => {
  const lookupError = Object.assign(new Error('Server Error'), { status: 500 });
  const authors = [
    { login: 'staff-member', members: makeMembers({ teams: ['curriculum'] }) },
    { login: 'renovate[bot]', members: makeMembers({ error: lookupError }) }
  ];
  for (const { login, members } of authors) {
    const { core, named } = await runWith({
      context: makeContext({ login, headRef: 'main', title: 'Fixed a typo', body: '' }),
      members
    });
    assert.equal(core.failed, null);
    assert.equal(named('issues.addLabels').length, 0);
    assert.equal(named('issues.createComment').length, 0);
    assert.equal(named('issues.removeLabel').length, 1);
    assert.match(named('pulls.update')[0].args.title, /^fix: /);
  }
});

test('commits that are not web-editor commits pass', async () => {
  const revert = {
    commit: { committer: { name: 'GitHub' }, message: 'Revert "update the file"' }
  };
  const cases = [
    { headRef: 'patch-1', commits: [commit('A Contributor')] },
    { headRef: 'patch-1', commits: [revert] },
    { headRef: 'codespace-fix', commits: [commit('GitHub')] }
  ];
  for (const { headRef, commits } of cases) {
    const { core, named } = await runWith({
      context: makeContext({ headRef }),
      github: makeGithub({ commits })
    });
    assert.equal(core.failed, null);
    assert.equal(named('issues.addLabels').length, 0);
  }
});

test('a PR from main and edited later gets the label but no comment', async () => {
  const { core, named } = await runWith({
    context: makeContext({ action: 'edited', headRef: 'main' })
  });
  assert.ok(core.failed);
  assert.deepEqual(named('issues.addLabels')[0].args.labels, [
    'deprioritized'
  ]);
  assert.equal(named('issues.createComment').length, 0);
});

test('a clean PR loses the label and gets a fixed title', async () => {
  const { core, named } = await runWith({
    context: makeContext({ title: 'Fixed a typo' })
  });
  assert.equal(core.failed, null);
  assert.equal(named('issues.addLabels').length, 0);
  assert.equal(named('issues.createComment').length, 0);
  assert.equal(named('issues.removeLabel').length, 1);
  const [update] = named('pulls.update');
  assert.match(update.args.title, /^fix: /);
});

test('the edited event posts no comment and keeps the title', async () => {
  const { core, named } = await runWith({
    context: makeContext({ action: 'edited', title: 'Fixed a typo', body: '' })
  });
  assert.ok(core.failed);
  assert.deepEqual(named('issues.addLabels')[0].args.labels, [
    'deprioritized'
  ]);
  assert.equal(named('issues.createComment').length, 0);
  assert.equal(named('pulls.update').length, 0);
});

test('a failed members lookup writes nothing', async () => {
  const failures = [
    { membersToken: '' },
    { members: makeMembers({ error: Object.assign(new Error('Bad credentials'), { status: 401 }) }) }
  ];
  for (const failure of failures) {
    const { core, calls } = await runWith({
      context: makeContext({ headRef: 'main', body: '' }),
      ...failure
    });
    assert.ok(core.failed);
    assert.deepEqual(calls, []);
  }
});

test('finds a web-editor commit after the 30th commit', async () => {
  const commits = Array.from({ length: 35 }, (_, index) =>
    commit(index === 32 ? 'GitHub' : 'A Contributor')
  );
  const { core, named } = await runWith({
    context: makeContext({ headRef: 'patch-3' }),
    github: makeGithub({ commits })
  });
  assert.ok(core.failed);
  const [comment] = named('issues.createComment');
  assert.match(comment.args.body, /Please do not add commits via the GitHub Web UI/);
});

test('a PR from main is flagged', async () => {
  const { core, named } = await runWith({
    context: makeContext({ headRef: 'main' })
  });
  assert.ok(core.failed);
  assert.deepEqual(named('issues.addLabels')[0].args.labels, [
    'deprioritized'
  ]);
  const [comment] = named('issues.createComment');
  assert.match(comment.args.body, /dedicated branch rather than your `main` branch/);
});

test('several flags post one comment', async () => {
  const { core, named } = await runWith({
    context: makeContext({ headRef: 'main', body: 'I fixed it.' })
  });
  assert.ok(core.failed);
  const comments = named('issues.createComment');
  assert.equal(comments.length, 1);
  assert.match(comments[0].args.body, /dedicated branch/);
  assert.match(comments[0].args.body, /missing the required checklist/);
});
