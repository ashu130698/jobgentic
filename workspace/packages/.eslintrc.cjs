// Layer-boundary ESLint config.
//
// This directory-level config enforces the project's "inward-only"
// dependency flow:
//
//   apps/*  ->  packages/*  (allowed)
//   packages/*  ->  apps/*  (FORBIDDEN)
//
// Packages are leaf-ish libraries (db, shared, security, ...). They must never
// depend on application code, otherwise the architecture degrades into a
// tangled monolith.

module.exports = {
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['@repo/api', '@repo/web', '@repo/worker'],
            message:
              'packages/* must not import from apps/*. Keep the dependency flow inward-only (apps -> packages).',
          },
        ],
      },
    ],
  },
};
