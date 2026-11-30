import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';

import { describe, it, beforeAll, afterAll, expect, vi } from 'vitest';

import jsdom from 'jsdom';
import lodash from 'lodash';

import {
  challengeTypes,
  hasNoSolution
} from '@freecodecamp/shared/config/challenge-types';
import { getLines } from '@freecodecamp/shared/utils/get-lines';
import { prefixDoctype } from '@freecodecamp/challenge-builder/build';

import { getChallengesForLang } from '../get-challenges.js';
import { challengeSchemaValidator } from '../../schema/challenge-schema.js';

import { curriculumSchemaValidator } from '../../schema/curriculum-schema.js';
import { validateMetaSchema } from '../../schema/meta-schema.js';
import { getBlockStructure } from '../file-handler.js';
import { FCC_CHALLENGE_ID, CURRICULUM_LOCALE } from '../config.js';
import ChallengeTitles from './utils/challenge-titles.js';
import MongoIds from './utils/mongo-ids.js';
import createPseudoWorker from './utils/pseudo-worker.js';

import { sortChallenges } from './utils/sort-challenges.js';

const { flatten, isEmpty, cloneDeep } = lodash;

// Opt-in diagnostics. Keep every test and report once per selected block.
const profileBlocks = new Set(
  (process.env.FCC_PROFILE_BLOCKS ?? '').split(',').filter(Boolean)
);
const phaseProfiles = new Map();

function getPhaseProfile(block) {
  if (!profileBlocks.has(block)) return;
  if (!phaseProfiles.has(block)) {
    phaseProfiles.set(block, {
      block,
      poolId: process.env.VITEST_POOL_ID,
      initial: {},
      solution: {}
    });
  }
  return phaseProfiles.get(block);
}

function recordPhase(profile, source, phase, elapsed) {
  if (!profile) return;
  const stats = (profile[source][phase] ??= { count: 0, ms: 0, maxMs: 0 });
  stats.count++;
  stats.ms += elapsed;
  stats.maxMs = Math.max(stats.maxMs, elapsed);
}

function profilePhase(profile, source, phase, run) {
  if (!profile) return run();
  const start = performance.now();
  const finish = () => {
    recordPhase(profile, source, phase, performance.now() - start);
  };
  try {
    return Promise.resolve(run()).finally(finish);
  } catch (error) {
    finish();
    throw error;
  }
}

function reportPhaseProfile(block) {
  const profile = phaseProfiles.get(block);
  if (!profile) return;
  console.log(`FCC_PHASE_PROFILE ${JSON.stringify(profile)}`);
  phaseProfiles.delete(block);
}

vi.mock(
  '@freecodecamp/challenge-builder/typescript-worker-handler',
  async importOriginal => {
    const actual = await importOriginal();

    // ts and tsvfs must match the versions used in the typescript-worker.
    const tsvfs = await import('@typescript/vfs-1.6.1');
    const ts = await import('typescript-5.9.2');
    // Load libraries from the same pinned version as the compiler.
    const tsLibDirectory = dirname(
      fileURLToPath(import.meta.resolve('typescript-5.9.2'))
    );
    const tsCompiler =
      await import('@freecodecamp/browser-scripts/ts-compiler');
    const compiler = new tsCompiler.Compiler(ts, tsvfs);
    let previousTsconfig;
    let hasConfiguredCompiler = false;

    const mustSetup = tsconfig =>
      !hasConfiguredCompiler ||
      JSON.stringify(tsconfig) !== JSON.stringify(previousTsconfig);

    return {
      ...actual,
      setupTSCompiler: tsconfig => {
        if (mustSetup(tsconfig)) {
          compiler.setup({ useNodeModules: true, tsLibDirectory, tsconfig });
          previousTsconfig = lodash.cloneDeep(tsconfig);
          hasConfiguredCompiler = true;
        }
      },
      compileTypeScriptCode: code => {
        const { result, error } = compiler.compile(code, 'index.tsx');
        if (error) throw error;
        return result;
      }
    };
  }
);

const dom = new jsdom.JSDOM('');
global.document = dom.window.document;
global.DOMParser = dom.window.DOMParser;

// The puppeteer page is global so that we can recreate it during tests, if
// needed.
let page;

const poolId = process.env.VITEST_POOL_ID;

async function createAndVisitNewPage() {
  const page = await globalThis.puppeteerBrowserContext[poolId].newPage();
  await page.goto(`http://127.0.0.1:8080/index.html`);
  return page;
}

async function newPageContext() {
  // Reuse a single page per worker/pool to avoid the overhead of creating a
  // new page for every block file.
  globalThis.__fccPuppeteerPages ??= {};
  globalThis.__fccPuppeteerPages[poolId] ??= globalThis.__fccPuppeteerPages[
    poolId
  ] = createAndVisitNewPage();

  return globalThis.__fccPuppeteerPages[poolId];
}

export async function defineTestsForBlock(testFilter) {
  const allChallenges = await getChallenges(CURRICULUM_LOCALE, testFilter);
  const nonCertificationChallenges = allChallenges.filter(
    ({ challengeType }) => challengeType !== 7
  );

  // This is a bit of a dirty hack, but when we're testing, we only need to
  // validate the challenges for the block we're testing once, rather than
  // once for each superBlock the challenge appears in.
  const firstSuperBlock = allChallenges[0]?.superBlock;
  const challenges = nonCertificationChallenges.filter(
    ({ superBlock }) => superBlock === firstSuperBlock
  );

  if (isEmpty(challenges)) {
    console.warn(
      `No non-certification challenges to test for block ${testFilter.block}.`
    );
    describe('Check challenges', () => {
      it('No non-certification challenges to test', () => {});
    });
    return;
  }
  const meta = {};
  for (const challenge of challenges) {
    const dashedBlockName = challenge.block;
    if (dashedBlockName && !meta[dashedBlockName]) {
      meta[dashedBlockName] = getBlockStructure(dashedBlockName);
      describe(`Meta structure for block ${dashedBlockName}`, () => {
        it('Has valid structure', () => {
          const result = validateMetaSchema(meta[dashedBlockName]);
          expect(result.error).toBeUndefined();
        });
      });
    }
  }

  const challengeData = { meta, challenges, lang: CURRICULUM_LOCALE };

  describe('Check challenges', async () => {
    if (profileBlocks.has(testFilter.block)) {
      afterAll(() => reportPhaseProfile(testFilter.block));
    }
    beforeAll(async () => {
      page = await newPageContext();
      global.Worker = createPseudoWorker(page);
    });

    await populateTestsForLang(challengeData, () => page);
  });
}

export async function getChallenges(lang, filters) {
  const challenges = await getChallengesForLang(lang, filters).then(
    curriculum => {
      // If there are filters, we're testing a single challenge or block, so we
      // can skip the validation.
      if (isEmpty(filters)) {
        const result = curriculumSchemaValidator(curriculum);
        if (result.error)
          throw new Error(
            `Curriculum validation failed: ${result.error.message}`
          );
      }
      return Object.keys(curriculum)
        .map(key => curriculum[key].blocks)
        .reduce((challengeArray, superBlock) => {
          const challengesForBlock = Object.keys(superBlock).map(
            key => superBlock[key].challenges
          );
          return [...challengeArray, ...flatten(challengesForBlock)];
        }, []);
    }
  );
  // This matches the order Gatsby uses (via a GraphQL query). Ideally both
  // should be sourced and sorted using a single query, but we're not there yet.
  return sortChallenges(challenges);
}

async function populateTestsForLang({ lang, challenges, meta }) {
  // We have to dynamically import this because otherwise it will not be mocked.
  // Presumably this is because we import from_this file in the generated block
  // test files and that happens before the mock is applied.
  const { buildChallenge } =
    await import('@freecodecamp/challenge-builder/build');
  const validateChallenge = challengeSchemaValidator();

  describe(`Language: ${lang}`, function () {
    const challengeTitles = new ChallengeTitles();
    const mongoIds = new MongoIds();

    challenges.forEach((challenge, id) => {
      // When testing single challenge, in project based curriculum,
      // challenge to test (current challenge) might not have solution.
      // Instead seed from next challenge is tested against tests from
      // current challenge. Next challenge is skipped from testing.
      if (FCC_CHALLENGE_ID && id > 0) return;

      const dashedBlockName = challenge.block;
      // TODO: once certifications are not included in the list of challenges,
      // stop returning early here.
      if (typeof dashedBlockName === 'undefined') return;
      describe(`Block: ${challenge.block}`, function () {
        describe(`Title: ${challenge.title}`, function () {
          describe(`ID: ${challenge.id}`, function () {
            // Note: the title in meta.json are purely for human readability and
            // do not include translations, so we do not validate against them.
            it(`Matches an ID in ${challenge.block}.json`, function () {
              const index = meta[dashedBlockName]?.challengeOrder?.findIndex(
                ({ id }) => id === challenge.id
              );
              expect(
                index,
                `Cannot find ID "${challenge.id}" in ${challenge.block}.json file for block "${dashedBlockName}"`
              ).toBeGreaterThanOrEqual(0);
            });

            it('Common checks', function () {
              const result = validateChallenge(challenge);

              expect(result.error).toBeUndefined();
              const { id, block, dashedName } = challenge;

              expect(dashedName).toBeDefined();

              const pathAndTitle = `${block}/${dashedName}`;
              const idVerificationMessage = mongoIds.check(id, block);
              expect(idVerificationMessage).toBeNull();
              const dupeTitleCheck = challengeTitles.check(dashedName, block);
              expect(
                dupeTitleCheck,
                `All challenges within a block must have a unique dashed name. ${dashedName} (at ${pathAndTitle}) is already assigned`
              ).toBeTruthy();
            });

            const { challengeType } = challenge;

            if (hasNoSolution(challengeType)) return;

            let { tests = [] } = challenge;
            tests = tests.filter(test => !!test.testString);
            if (tests.length === 0) {
              it('Check tests. No tests.', () => {});
              return;
            }

            if (challengeType === challengeTypes.backend) {
              it('Check tests is not implemented.', () => {});
              return;
            }

            it('Has challenge files', function () {
              expect(
                challenge.challengeFiles,
                `challengeFiles should exist. Check that the challenge has a "seed" section in the markdown file.`
              ).toBeDefined();
            });

            // The python tests are (currently) slow, so we give them more time.
            const timePerTest =
              challengeType === challengeTypes.python ? 10000 : 5000;
            it(
              'Test suite must fail on the initial contents',
              async function () {
                // suppress errors in the console.
                const oldConsoleError = console.error;
                console.error = () => {};
                let fails = false;
                let testRunner;
                // TODO: if this times out, try wrapping this whole test in a
                // new describe block and create the runner in a beforeAll (i.e.
                // same as "Check tests against solutions")
                try {
                  testRunner = await createTestRunner(
                    challenge,
                    challenge.challengeFiles,
                    buildChallenge,
                    false,
                    'initial'
                  );
                } catch (e) {
                  console.error(
                    `Error creating test runner for initial contents`
                  );
                  console.error(e);
                  fails = true;
                }
                if (!fails) {
                  try {
                    await testRunner(tests);
                  } catch {
                    fails = true;
                  }
                }
                console.error = oldConsoleError;
                expect(
                  fails,
                  'Test suite should fail on the initial contents'
                ).toBe(true);
              },
              timePerTest * tests.length + 20000
            );

            let { solutions = [] } = challenge;

            // if there's an empty string as solution, this is likely a mistake
            // TODO: what does this look like now? (this being detection of empty
            // lines in solutions - rather than entirely missing solutions)

            // We need to track where the solution came from to give better
            // feedback if the solution is failing.
            let solutionFromNext = false;

            if (isEmpty(solutions)) {
              // if there are no solutions in the challenge, it's assumed the next
              // challenge's seed will be a solution to the current challenge.
              // This is expected to happen in the project based curriculum.

              const nextChallenge = challenges[id + 1];

              if (nextChallenge) {
                const solutionFiles = cloneDeep(nextChallenge.challengeFiles);
                if (!solutionFiles) {
                  throw Error(
                    `No solution found.
Check the next challenge (${nextChallenge.title}): it should have a seed which solves the current challenge.
For example:

# --seed--

## --seed-contents--

\`\`\`js
seed goes here
\`\`\`
                  `
                  );
                }
                const solutionFilesWithEditableContents = solutionFiles.map(
                  file => ({
                    ...file,
                    editableContents: getLines(
                      file.contents,
                      file.editableRegionBoundaries
                    )
                  })
                );
                // Since there is only one seed, there can only be one solution,
                // but the tests assume solutions is an array.
                solutions = [solutionFilesWithEditableContents];
                solutionFromNext = true;
              } else {
                throw Error(
                  `solution omitted for ${challenge.superBlock} ${challenge.block} ${challenge.title}`
                );
              }
            }

            // TODO: the no-solution filtering is a little convoluted:
            const noSolution = new RegExp('// solution required');

            const filteredSolutions = solutions.filter(solution => {
              return !isEmpty(
                solution.filter(
                  challengeFile => !noSolution.test(challengeFile.contents)
                )
              );
            });

            if (isEmpty(filteredSolutions)) {
              it('Check tests. No solutions', () => {});
              return;
            }

            describe('Check tests against solutions', function () {
              solutions.forEach((solution, index) => {
                let testRunner;
                // Creating the test runner can be slow, so we do it in
                // beforeAll rather than the test itself.
                beforeAll(async () => {
                  testRunner = await createTestRunner(
                    challenge,
                    solution,
                    buildChallenge,
                    solutionFromNext,
                    'solution'
                  );
                });

                it(
                  `Solution ${index + 1} must pass the tests`,
                  async function () {
                    try {
                      await testRunner(tests);
                    } catch (e) {
                      expect(e).toBeUndefined();
                    }
                  },
                  timePerTest * tests.length + 2000
                );
              });
            });
          });
        });
      });
    });
  });
}

async function createTestRunner(
  challenge,
  solutionFiles,
  buildChallenge,
  solutionFromNext,
  profileSource
) {
  const profile = getPhaseProfile(challenge.block);
  const { runnerTypes } = await import('@freecodecamp/challenge-builder/build');

  const challengeFiles = replaceChallengeFilesContentsWithSolutions(
    challenge.challengeFiles,
    solutionFiles
  );

  const { build, sources, loadEnzyme } = await profilePhase(
    profile,
    profileSource,
    'build',
    () =>
      buildChallenge(
        {
          ...challenge,
          challengeFiles
        },
        { usesTestRunner: true }
      )
  );

  if (!page) throw new Error('Browser page is not ready yet');

  // Host elapsed time: includes readiness check, browser IPC and runner init.
  const evaluator = await profilePhase(profile, profileSource, 'init', () =>
    getContextEvaluator(
      {
        // passing in challengeId so it's easier to debug timeouts
        challengeId: challenge.id,
        build,
        sources,
        type: runnerTypes[challenge.challengeType],
        loadEnzyme,
        hooks: challenge.hooks
      },
      profile,
      profileSource
    )
  );

  return async tests => {
    const testStrings = tests.map(test => test.testString);

    // Includes the whole unchanged hint list and its browser IPC round trip.
    const results = await profilePhase(profile, profileSource, 'hints', () =>
      evaluator.evaluate(testStrings, 5000)
    );
    for (let i = 0; i < results.length; i++) {
      const { err } = results[i];
      let { text } = tests[i];
      if (err) {
        text = 'Test text: ' + text;
        const newMessage = solutionFromNext
          ? 'Check next step for solution!\n' + text
          : text;
        err.message = `${newMessage}
Original message: ${err.message}`;
        throw err;
      }
    }
  };
}

function replaceChallengeFilesContentsWithSolutions(
  challengeFiles,
  solutionFiles
) {
  return challengeFiles.map(file => {
    const matchingSolutionFile = solutionFiles.find(
      ({ ext, name }) => ext === file.ext && file.name === name
    );
    if (!matchingSolutionFile) {
      throw Error(
        `No matching solution file found for ${file.name}.${file.ext} - this likely means the seed code for the next step is missing the ${file.ext} code block.`
      );
    }
    return {
      ...file,
      contents: matchingSolutionFile.contents,
      editableContents: matchingSolutionFile.editableContents
    };
  });
}

async function getContextEvaluator(config, profile, profileSource) {
  await initializeTestRunner(config, profile, profileSource);

  return {
    evaluate: async (testStrings, timeout) => {
      const response = await profilePhase(
        profile,
        profileSource,
        'hintsHost',
        () =>
          page.evaluate(
            async (type, testStrings, timeout, profileEnabled) => {
              const start = profileEnabled
                ? globalThis.performance.now()
                : undefined;
              const results = await window.FCCTestRunner.getRunner(
                type
              ).runAllTests(testStrings, timeout);
              return profileEnabled
                ? { results, browserMs: globalThis.performance.now() - start }
                : results;
            },
            config.type,
            testStrings,
            timeout,
            Boolean(profile)
          )
      );
      if (!profile) return response;
      recordPhase(profile, profileSource, 'hintsBrowser', response.browserMs);
      return response.results;
    }
  };
}

async function _initializeTestRunner(
  { build, sources, type, hooks, loadEnzyme },
  profile,
  profileSource
) {
  const source = type === 'dom' ? prefixDoctype({ build, sources }) : build;
  const browserTiming = await profilePhase(
    profile,
    profileSource,
    'initHost',
    () =>
      page.evaluate(
        async (sources, source, type, hooks, loadEnzyme, profileEnabled) => {
          const start = profileEnabled
            ? globalThis.performance.now()
            : undefined;
          const observeLoad = profileEnabled && type === 'dom';
          let iframeLoadMs;
          let iframeLoadCount = 0;
          const onFrameLoad = event => {
            if (
              event.target instanceof HTMLIFrameElement &&
              event.target.id === 'test-frame'
            ) {
              iframeLoadCount++;
              iframeLoadMs ??= globalThis.performance.now() - start;
            }
          };
          if (observeLoad) {
            document.addEventListener('load', onFrameLoad, true);
          }
          try {
            await window.FCCTestRunner.createTestRunner({
              source,
              type,
              code: sources,
              hooks,
              loadEnzyme
            });
            if (!profileEnabled) return;
            const browserMs = globalThis.performance.now() - start;
            return { browserMs, iframeLoadMs, iframeLoadCount };
          } finally {
            if (observeLoad) {
              document.removeEventListener('load', onFrameLoad, true);
            }
          }
        },
        sources,
        source,
        type,
        hooks,
        loadEnzyme,
        Boolean(profile)
      )
  );
  // Browser timings are available for successful round trips; host timings also
  // include failed attempts. Compare counts before subtracting their totals.
  if (!profile) return;
  recordPhase(profile, profileSource, 'initBrowser', browserTiming.browserMs);
  if (type === 'dom') {
    const loadStats = (profile[profileSource].iframeLoadBrowser ??= {
      count: 0,
      ms: 0,
      maxMs: 0,
      missingCount: 0,
      multipleCount: 0
    });
    if (Number.isFinite(browserTiming.iframeLoadMs)) {
      recordPhase(
        profile,
        profileSource,
        'iframeLoadBrowser',
        browserTiming.iframeLoadMs
      );
      recordPhase(
        profile,
        profileSource,
        'postLoadInitBrowser',
        browserTiming.browserMs - browserTiming.iframeLoadMs
      );
      if (browserTiming.iframeLoadCount > 1) loadStats.multipleCount++;
    } else {
      loadStats.missingCount++;
    }
  }
}

async function initializeTestRunner(
  { build, sources, type, hooks, loadEnzyme },
  profile,
  profileSource
) {
  // Ensure FCCTestRunner is available before creating it
  await profilePhase(profile, profileSource, 'ready', () =>
    page.waitForFunction(
      'window.FCCTestRunner && window.FCCTestRunner.createTestRunner',
      { timeout: 5000 }
    )
  );

  try {
    await _initializeTestRunner(
      { build, sources, type, hooks, loadEnzyme },
      profile,
      profileSource
    );
  } catch (e) {
    // It's not clear why, but sometimes the iframe load times out. It seems to
    // be an issue with Puppeteer, so we give it one more try to reduce test
    // flakiness.
    if (e.message.includes('Timed out waiting for the test frame to load')) {
      console.warn('Test frame load timed out. Retrying...');
      page = await createAndVisitNewPage();
      await _initializeTestRunner(
        { build, sources, type, hooks, loadEnzyme },
        profile,
        profileSource
      );
    } else {
      throw e;
    }
  }
}
