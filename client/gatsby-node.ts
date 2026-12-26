/* oxlint-disable typescript/no-explicit-any, typescript/no-require-imports, typescript/no-unsafe-assignment, typescript/no-unsafe-call, typescript/no-unsafe-member-access */

const MonacoWebpackPlugin = require('monaco-editor-webpack-plugin');
const path = require('node:path');
const { createRequire } = require('node:module');

// Keep module resolution at runtime when Gatsby bundles this TypeScript file.
const resolveModule = createRequire(__filename).resolve;
const monacoEditorEntry = resolveModule('monaco-editor/editor');

const env = require('./config/env.json');
const { createSuperBlockIntroPages } = require('./utils/gatsby');

exports.createPages = async function createPages({
  actions,
  graphql,
  reporter
}: any) {
  if (!env.algoliaAPIKey || !env.algoliaAppId) {
    if (process.env.FREECODECAMP_NODE_ENV === 'production') {
      throw new Error(
        'Algolia App id and API key are required to start the client!'
      );
    } else {
      reporter.info(
        'Algolia keys missing or invalid. Required for search to yield results.'
      );
    }
  }

  if (!env.stripePublicKey) {
    if (process.env.FREECODECAMP_NODE_ENV === 'production') {
      throw new Error('Stripe public key is required to start the client!');
    } else {
      reporter.info(
        'Stripe public key is missing or invalid. Required for Stripe integration.'
      );
    }
  }

  const { createPage } = actions;

  const result = await graphql(`
    {
      allSuperBlockStructure {
        nodes {
          superBlock
        }
      }
    }
  `);

  if (result.errors) {
    reporter.panic('createPages GraphQL query failed', result.errors);
  }

  const {
    data: { allSuperBlockStructure }
  } = result;

  const superBlocks = allSuperBlockStructure.nodes.map(
    (node: { superBlock: string }) => node.superBlock
  );

  superBlocks.forEach((superBlock: string) => {
    createSuperBlockIntroPages(createPage)({ superBlock });
  });
};

exports.onCreateWebpackConfig = ({ stage, actions, plugins }: any) => {
  const newPlugins = [
    // We add the shims of the node globals to the global scope
    plugins.provide({
      Buffer: ['buffer', 'Buffer']
    }),
    plugins.provide({
      process: 'process/browser'
    })
  ];

  // The monaco editor relies on some browser only globals so should not be
  // involved in SSR. Also, if the plugin is used during the 'build-html' or
  // 'develop-html' stage it overwrites the minfied files with ordinary ones.

  if (stage !== 'build-html' && stage !== 'develop-html') {
    newPlugins.push(
      new MonacoWebpackPlugin({
        filename: '[name].worker-[contenthash].js',
        // The plugin reads Monaco's metadata through its legacy filesystem path.
        monacoEditorPath: path.resolve(monacoEditorEntry, '../../..')
      })
    );
  }

  actions.setWebpackConfig({
    resolve: {
      alias: {
        // react-monaco-editor has not migrated to Monaco's public entry points.
        'monaco-editor/esm/vs/editor/editor.api$': monacoEditorEntry
      },
      fallback: {
        fs: false,
        path: 'path-browserify',
        assert: 'assert',
        crypto: 'crypto-browserify',
        util: 'util/util',
        buffer: 'buffer',
        stream: 'stream-browserify',
        process: 'process/browser',
        url: 'url'
      }
    },
    plugins: newPlugins,
    ignoreWarnings: [
      (warning: Error) => {
        if (warning instanceof Error) {
          if (warning.message.includes('mini-css-extract-plugin')) {
            return true;
          }
        }
        return false;
      }
    ]
  });
};

exports.onCreateBabelConfig = ({ actions }: any) => {
  actions.setBabelPlugin({
    name: '@babel/plugin-proposal-function-bind'
  });

  actions.setBabelPlugin({
    name: '@babel/plugin-proposal-export-default-from'
  });
};

exports.createSchemaCustomization = ({ actions }: any) => {
  const { createTypes } = actions;

  // This hook is supported by the test runner, but is not currently used by the
  // client, so we have to tell Gatsby that it exists.
  const typeDefs = `
    type ChallengeNodeChallengeHooks {
      afterEach: String
    }
  `;

  createTypes(typeDefs);
};
