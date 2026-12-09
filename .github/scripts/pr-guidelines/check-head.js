'use strict';

const PATCH_BRANCH = /^patch-[0-9]+$/;

const isWebCommit = ({ commit: { committer, message } }) =>
  committer?.name === 'GitHub' && !/revert/i.test(message);

module.exports = async ({ github, context }) => {
  const {
    action,
    pull_request: {
      number,
      head: { ref }
    }
  } = context.payload;
  const flags = [];

  if (action !== 'edited' && PATCH_BRANCH.test(ref)) {
    const commits = await github.paginate(github.rest.pulls.listCommits, {
      ...context.repo,
      pull_number: number,
      per_page: 100
    });
    if (commits.some(isWebCommit)) flags.push('web_commits');
  }

  if (ref === 'main') flags.push('main_branch');

  return flags;
};
