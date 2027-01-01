import tseslint from 'typescript-eslint';
import jsdoc from 'eslint-plugin-jsdoc';

export default tseslint.config(
  { ignores: ['.claude/**', '**/dist/**', '**/dist-e2e/**', '**/e2e/.results/**', '**/e2e/screenshots/**', '**/node_modules/**', 'coverage/**'] },
  ...tseslint.configs.strict,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { jsdoc },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      // Project rule: every function, component and hook is documented.
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: false,
          require: { FunctionDeclaration: true, ArrowFunctionExpression: false, FunctionExpression: false },
          contexts: ['VariableDeclarator > ArrowFunctionExpression'],
        },
      ],
      'jsdoc/require-param': 'error',
      'jsdoc/require-returns': 'error',
    },
  },
);
