import js from '@eslint/js'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', '.semgrep/__fixtures__/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // [FS-BUILD-ANY] `any` erases a wire-contract type the client mirrors from
      // @gladensystems/renex-contract. Semgrep catches the common cast shapes; this catches the rest.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'off',
    },
  },
  {
    // Node tooling / CLI files use Node runtime globals — declare them so `no-undef` doesn't misfire
    // (the gate scripts, the bin entry, and the flat-config/vitest config files).
    files: ['scripts/**', 'bin/**', '**/*.mjs', '*.config.{ts,mjs}'],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        Buffer: 'readonly',
        URL: 'readonly',
        fetch: 'readonly',
      },
    },
  },
)
