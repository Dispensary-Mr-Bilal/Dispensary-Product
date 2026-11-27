import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';

const eslintConfig = [
  ...nextCoreWebVitals,
  {
    rules: {
      // React 18 codebase: keep Compiler-specific React 19 rules as warnings
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
    },
  },
  {
    ignores: ['.next/**', '.next-iso-*/**', 'node_modules/**', 'scripts/**', 'backups/**', 'deploy/**'],
  },
];

export default eslintConfig;
