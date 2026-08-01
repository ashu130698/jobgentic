// Apps are siblings: no app may import implementation code from another app.
// Shared code lives in packages/* only.
module.exports = {
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          { group: ['@repo/api'], message: 'apps must not import from @repo/api' },
          { group: ['@repo/web'], message: 'apps must not import from @repo/web' },
          { group: ['@repo/worker'], message: 'apps must not import from @repo/worker' },
        ],
      },
    ],
  },
};
