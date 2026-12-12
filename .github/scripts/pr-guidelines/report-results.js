'use strict';

const FOOTER =
  '\n\n---\nJoin us in our [chat room](https://discord.gg/PRyKn3Vbay) or our [forum](https://forum.freecodecamp.org/c/contributors/3) if you have any questions or need help with contributing.';

const TEMPLATE_BLOCK = [
  '```md',
  'Checklist:',
  '',
  '<!-- Please follow this checklist and put an x in each of the boxes, like this: [x]. It will ensure that our team takes your pull request seriously. -->',
  '',
  '- [ ] I have read and followed the [contribution guidelines](https://contribute.freecodecamp.org).',
  '- [ ] I have read and followed the [how to open a pull request guide](https://contribute.freecodecamp.org/how-to-open-a-pull-request/).',
  "- [ ] My pull request targets the `main` branch of freeCodeCamp.",
  '- [ ] I have tested these changes either locally on my machine, or GitHub Codespaces.',
  '',
  '<!--If your pull request closes a GitHub issue, replace the XXXXX below with the issue number.-->',
  '',
  'Closes #XXXXX',
  '',
  '<!-- Feel free to add any additional description of changes below this line -->',
  '```'
].join('\n');

const MESSAGES = {
  web_commits: [
    '**Please do not add commits via the GitHub Web UI.**',
    '',
    'It generally means you have yet to test these changes in a development setup or complete any prerequisites. We need you to follow the guides mentioned in the checklist. Please revalidate these changes in a developer environment and confirm how you validated your changes.'
  ].join('\n'),
  main_branch: [
    '**We recommend opening pull requests from a dedicated branch rather than your `main` branch.**',
    '',
    'Using a separate branch for each change lets you work on multiple things at the same time without them interfering with one another. Since this PR is opened from your `main` branch, any new commits you push to `main` will be added to this PR while it stays open. After it is merged, you will need to reset your `main` branch as described in the [basic Git workflow guide](https://contribute.freecodecamp.org/basic-git-workflow/) to keep it in sync with the upstream repository.'
  ].join('\n'),
  incomplete_checklist: [
    '**Checklist:** The PR description is missing the required checklist or some of its items are not completed:',
    '',
    '1. The `Checklist:` heading is present in the PR description.',
    '2. The checkbox items are ticked (changed from `[ ]` to `[x]`).',
    '3. You have actually completed the items in the checklist.',
    '',
    'Please edit your PR description to include the following template with the checklist items completed.',
    '',
    TEMPLATE_BLOCK
  ].join('\n')
};

module.exports = flags =>
  [
    'Hi there,',
    '',
    'Thanks for opening this pull request.',
    '',
    'The automated checks found some issues:',
    '',
    flags.map(flag => MESSAGES[flag]).join('\n\n')
  ].join('\n') + FOOTER;
