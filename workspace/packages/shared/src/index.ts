/**
 * @repo/shared
 * ============
 * Cross-cutting contracts shared by every app and package:
 *   - constants
 *   - enums / string-literal unions
 *   - generic types (pagination, envelopes, errors)
 *   - Zod DTO schemas used by BOTH the API (server-side validation) and the
 *     web client (typed fetch + form validation).
 *
 * RULE: this package is a leaf. It must not import from any other package.
 * Everything in here is plain TypeScript + Zod.
 */

export * from './constants';
export * from './enums';
export * from './errors';
export * from './types';
export * from './schemas';

// Re-export the Zod namespace so consumers never depend on zod directly.
export { z, type ZodType } from 'zod';
