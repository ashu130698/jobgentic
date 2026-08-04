import { beforeEach, describe, expect, it, vi } from 'vitest';

import { prisma } from '@repo/db';

import { HealthController } from './health.controller';

vi.mock('@repo/db', () => ({
  prisma: {
    $queryRaw: vi.fn(),
  },
}));

describe('HealthController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns a service tag and uptime in liveness responses', () => {
    const controller = new HealthController({ error: vi.fn() } as any);

    const response = controller.liveness();

    expect(response).toMatchObject({
      status: 'ok',
      service: 'jobgentic-api',
    });
    expect(response.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });

  it('returns readiness details including a timestamp when the database is reachable', async () => {
    vi.mocked(prisma.$queryRaw).mockResolvedValueOnce([{ '?column?': 1 }]);

    const controller = new HealthController({ error: vi.fn() } as any);

    const response = await controller.readiness();

    expect(response).toMatchObject({
      status: 'ready',
      service: 'jobgentic-api',
    });
    expect(typeof response.checkedAt).toBe('string');
  });
});
