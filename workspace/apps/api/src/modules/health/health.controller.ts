import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { prisma } from '@repo/db';
import type { Logger } from '@repo/observability';

import { Public } from '../../common/decorators/public.decorator';
import { APP_LOGGER } from '../../config/logging.provider';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@Inject(APP_LOGGER) private readonly logger: Logger) {}

  /** Liveness: the process is up and answering requests. */
  @Get()
  @Public()
  @ApiOperation({ summary: 'Liveness probe.' })
  liveness() {
    return {
      status: 'ok',
      service: 'jobgentic-api',
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }

  /**
   * Readiness: the service can do real work (DB reachable). Orchestrators
   * (k8s / load balancers) should only route traffic when this returns 200.
   */
  @Get('ready')
  @Public()
  @ApiOperation({ summary: 'Readiness probe (checks database connectivity).' })
  async readiness() {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ready',
        service: 'jobgentic-api',
        checkedAt: new Date().toISOString(),
      };
    } catch (err) {
      this.logger.error({ err }, 'readiness check failed: database unreachable');
      throw new ServiceUnavailableException('Database unreachable.');
    }
  }
}
