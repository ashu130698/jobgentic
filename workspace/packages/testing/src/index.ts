/**
 * @repo/testing
 * =============
 * Shared test utilities: deterministic fake data + repo helpers used across
 * package and app test suites. Kept tiny on purpose — expand as tests grow.
 */

/** Deterministic pseudo-random email for tests (no external deps). */
export function makeTestEmail(seed = 'user'): string {
  return `${seed}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

export function makeTestPassword(): string {
  return 'Str0ng-Passw0rd!';
}
