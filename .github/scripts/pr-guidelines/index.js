'use strict';

const checkAllowList = require('./check-allow-list.js');
const checkHead = require('./check-head.js');
const checkPrTemplate = require('./check-pr-template.js');
const fixPrTitle = require('./fix-pr-title.js');
const reportResults = require('./report-results.js');

const LABEL = 'deprioritized';

const removeLabel = async ({ github, issue }) => {
  try {
    await github.rest.issues.removeLabel({ ...issue, name: LABEL });
  } catch (error) {
    if (error.status !== 404) throw error;
  }
};

module.exports = async ({ github, context, core, getOctokit, membersToken }) => {
  if (!membersToken) {
    core.setFailed('MEMBERS_READ_TOKEN is not set.');
    return;
  }

  const {
    action,
    pull_request: { number, body, user }
  } = context.payload;
  const edited = action === 'edited';
  const issue = { ...context.repo, issue_number: number };

  let allowListed;
  try {
    allowListed = await checkAllowList({
      members: getOctokit(membersToken),
      org: context.repo.owner,
      username: user.login
    });
  } catch (error) {
    core.setFailed(`The team membership lookup failed: ${error.message}`);
    return;
  }

  if (allowListed) {
    if (!edited) await fixPrTitle({ github, context });
    await removeLabel({ github, issue });
    return;
  }

  const flags = await checkHead({ github, context });
  if (flags.length === 0 && !edited) await fixPrTitle({ github, context });
  if (!checkPrTemplate({ body })) flags.push('incomplete_checklist');

  if (flags.length === 0) {
    await removeLabel({ github, issue });
    return;
  }

  await github.rest.issues.addLabels({ ...issue, labels: [LABEL] });
  if (!edited) {
    await github.rest.issues.createComment({
      ...issue,
      body: reportResults(flags)
    });
  }
  core.setFailed(`The PR does not follow the guidelines: ${flags.join(', ')}.`);
};
