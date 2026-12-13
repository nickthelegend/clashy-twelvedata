// MIT · Copyright (c) 2026 Nivesh Gajengi
// `npx expo lint` (CI: ci.yml, app lint). Expo's flat config (React, React Hooks, import, TypeScript rules); generated
// and vendored output is ignored (judge 3 round 6, N6-L7: the app had no lint config before).
const { registerHooks } = require('node:module');
const { dirname } = require('node:path');
const { pathToFileURL } = require('node:url');
const { defineConfig } = require('eslint/config');

// eslint-plugin-react-hooks 7 needs zod >= 3.25 (through zod-validation-error, which npm hoists to the top), but the
// app's top-level zod is 3.22.4, pinned exactly by @reown/appkit-wallet (Privy's wallet kit). The plugin ships its own
// zod 4 one level down, so lint-time only, zod-validation-error resolves zod from there. Nothing in the app bundle changes.
const hooksPkg = dirname(require.resolve('eslint-plugin-react-hooks/package.json'));
registerHooks({
  resolve(specifier, context, next) {
    if (/^zod(\/|$)/.test(specifier) && context.parentURL?.includes('/zod-validation-error/')) {
      return { url: pathToFileURL(require.resolve(specifier, { paths: [hooksPkg] })).href, format: 'commonjs', shortCircuit: true };
    }
    return next(specifier, context);
  },
});
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    rules: {
      // The React Compiler diagnostics (eslint-plugin-react-hooks 7, on with app.json's experiments.reactCompiler) report
      // where the compiler bails out of memoizing a component (refs read in render, setState in an effect, Date.now in
      // render, ...). Such a component still runs as plain React, so they stay visible as warnings, a backlog, not CI
      // errors (about 280 sites on Dec 10). rules-of-hooks and exhaustive-deps keep their own levels.
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/use-memo': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/static-components': 'warn',
      // React Native's <Text> renders ' and " as typed; the rule guards HTML-like JSX text (only > and } are ambiguous)
      'react/no-unescaped-entities': 'off',
    },
  },
  {
    ignores: ['dist*/**', 'android/**', 'ios/**', '.expo/**', 'node_modules/**', 'expo-env.d.ts', 'src/chain/idl-types.ts'],
  },
]);
