import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { config as loadDotenv } from 'dotenv';

const MAX_WALK_DEPTH = 8;

/**
 * Loads the nearest `.env` file by walking up from the current working
 * directory (monorepo apps run from `apps/*`, but the shared `.env` lives at
 * the repo root).
 *
 * dotenv does NOT override already-set environment variables, so real
 * deployment env always wins over the file.
 */
export function loadEnvFile(): void {
  let dir = process.cwd();

  for (let i = 0; i < MAX_WALK_DEPTH; i++) {
    const candidate = resolve(dir, '.env');
    if (existsSync(candidate)) {
      loadDotenv({ path: candidate });
      return;
    }
    const parent = resolve(dir, '..');
    if (parent === dir) {
      return;
    }
    dir = parent;
  }
}
