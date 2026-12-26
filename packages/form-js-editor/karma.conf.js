const path = require('path');

const { NormalModuleReplacementPlugin } = require('webpack');

const coverage = process.env.COVERAGE;

const collectTranslations = process.env.COLLECT_TRANSLATIONS;

// configures browsers to run test against
// any of [ 'ChromeHeadless', 'Chrome', 'Firefox' ]
const browsers = (process.env.TEST_BROWSERS || 'ChromeHeadless').split(',');

const singleStart = process.env.SINGLE_START;

const suite = coverage ? 'test/coverageBundle.js' : 'test/testBundle.js';

module.exports = function (karma) {
  const config = {
    frameworks: ['webpack', 'mocha'],

    files: [suite],

    preprocessors: {
      [suite]: ['webpack', 'env'],
    },

    envPreprocessor: ['NODE_ENV'],

    reporters: ['spec'].concat(coverage ? 'coverage' : []),

    specReporter: {
      maxLogLines: 10,
      suppressSummary: true,
      suppressErrorSummary: false,
      suppressFailed: false,
      suppressPassed: false,
      suppressSkipped: true,
      showBrowser: false,
      showSpecTiming: false,
      failFast: false,
    },

    coverageReporter: {
      reporters: [{ type: 'lcov', subdir: '.' }],
    },

    // these custom viewport sizes are necessary so the editor lays out in rows in the tests
    customLaunchers: {
      ChromeHeadlessLarge: {
        base: 'ChromeHeadless',
        flags: ['--window-size=1920,1080', '--disable-web-security'],
      },
      ChromeLarge: {
        base: 'Chrome',
        flags: ['--window-size=1920,1080', '--disable-web-security'],
      },
    },

    browsers: browsers.map((browser) => {
      if (browser === 'ChromeHeadless') return 'ChromeHeadlessLarge';
      if (browser === 'Chrome') return 'ChromeLarge';
      return browser;
    }),

    singleRun: true,
    autoWatch: false,

    webpack: {
      mode: 'development',
      module: {
        rules: [
          {
            test: require.resolve('./test/globals.js'),
            sideEffects: true,
          },
          {
            test: /\.js$/,
            enforce: 'pre',
            use: ['source-map-loader'],
          },
          {
            test: /\.s[ac]ss$/i,
            use: ['css-loader', 'sass-loader'],
          },
          {
            test: /\.css$/,
            use: 'raw-loader',
          },
          {
            test: /\.m?js$/,
            exclude: /node_modules/,
            use: {
              loader: 'babel-loader',
              options: {
                plugins: [
                  [
                    '@babel/plugin-transform-react-jsx',
                    {
                      importSource: 'preact',
                      runtime: 'automatic',
                    },
                  ],
                  '@babel/plugin-transform-react-jsx-source',
                ].concat(
                  coverage
                    ? [
                        [
                          'istanbul',
                          {
                            include: ['src/**'],
                          },
                        ],
                      ]
                    : [],
                ),
              },
            },
          },
          {
            test: /\.svg$/,
            use: ['@svgr/webpack'],
          },
        ],
      },
      plugins: [
        new NormalModuleReplacementPlugin(/^(..\/preact|preact)(\/[^/]+)?$/, function (resource) {
          const replMap = {
            'preact/hooks': path.resolve('../../node_modules/preact/hooks/dist/hooks.module.js'),
            'preact/jsx-runtime': path.resolve('../../node_modules/preact/jsx-runtime/dist/jsxRuntime.module.js'),
            preact: path.resolve('../../node_modules/preact/dist/preact.module.js'),
            '../preact/hooks': path.resolve('../../node_modules/preact/hooks/dist/hooks.module.js'),
            '../preact/jsx-runtime': path.resolve('../../node_modules/preact/jsx-runtime/dist/jsxRuntime.module.js'),
            '../preact': path.resolve('../../node_modules/preact/dist/preact.module.js'),
          };

          const replacement = replMap[resource.request];

          if (!replacement) {
            return;
          }

          resource.request = replacement;
        }),
      ],
      resolve: {
        mainFields: ['browser', 'module', 'main'],
        modules: ['node_modules', __dirname],
        alias: {
          react: 'preact/compat',
          'react-dom': 'preact/compat',
        },
      },
      devtool: 'eval-source-map',
    },
  };

  if (collectTranslations) {
    config.plugins = [].concat(
      config.plugins || ['karma-*'],
      require('@bpmn-io/form-js-i18n/tasks/translation-reporter.cjs'),
    );
    config.reporters = [].concat(config.reporters, 'translation-reporter');
    config.envPreprocessor = [].concat(config.envPreprocessor || [], 'COLLECT_TRANSLATIONS');
  }

  if (singleStart) {
    config.browsers = [].concat(config.browsers, 'Debug');
    config.envPreprocessor = [].concat(config.envPreprocessor || [], 'SINGLE_START');
  }

  karma.set(config);
};
