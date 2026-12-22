// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = defineConfig([
  {
    ignores: ['src/app/shared/ui/**'],
  },
  {
    files: ['**/*.ts'],
    linterOptions: { noInlineConfig: true },
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'app',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'app',
          style: 'kebab-case',
        },
      ],
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-ignore': true,
          'ts-expect-error': true,
          'ts-nocheck': true,
          'ts-check': false,
        },
      ],
    },
  },
  {
    files: ['**/*.html'],
    linterOptions: { noInlineConfig: true },
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {},
  },
  {
    files: ['src/app/features/**/*.html'],
    plugins: {
      design: {
        rules: {
          'no-sub-xs-text': {
            meta: {
              type: 'problem',
              schema: [],
              messages: {
                found: 'Cỡ chữ nhỏ hơn text-xs (12px) bị cấm theo docs/rules/design.md §2.',
              },
            },
            create(context) {
              return {
                Program() {
                  const text = context.sourceCode.getText();
                  const re = /\btext-\[(?:[0-9]|1[01])px\]/g;
                  let m;
                  while ((m = re.exec(text)) !== null) {
                    const start = context.sourceCode.getLocFromIndex(m.index);
                    const end = context.sourceCode.getLocFromIndex(m.index + m[0].length);
                    context.report({ loc: { start, end }, messageId: 'found' });
                  }
                },
              };
            },
          },
        },
      },
    },
    rules: {
      'design/no-sub-xs-text': 'error',
    },
  },
]);
