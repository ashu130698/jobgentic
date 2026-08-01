import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { loadApiEnv, loadEnvFile } from '@repo/config';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { ZodValidationPipe } from './common/pipes/zod-validation.pipe';
import { APP_LOGGER } from './config/logging.provider';

/**
 * API bootstrap.
 *
 * Startup order matters:
 *   1. Validate env FIRST (fail fast on misconfiguration).
 *   2. Create the Nest app.
 *   3. Apply global security + consistency middleware/pipes/filters/interceptors.
 */
async function bootstrap(): Promise<void> {
  loadEnvFile(); // load repo-root .env before validating configuration
  const env = loadApiEnv();

  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  const logger = app.get(APP_LOGGER);

  // ---- Security -----------------------------------------------------------
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: [env.WEB_APP_URL, ...env.CORS_ORIGINS],
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id'],
  });

  // ---- Global wiring ------------------------------------------------------
  app.setGlobalPrefix('api');
  app.use(new RequestIdMiddleware().use);
  app.useGlobalFilters(new AllExceptionsFilter(app.get(APP_LOGGER)));
  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalPipes(new ZodValidationPipe()); // global no-op; schemas are bound per-route

  // ---- API documentation --------------------------------------------------
  const swaggerConfig = new DocumentBuilder()
    .setTitle('AI Interview Copilot API')
    .setDescription('REST API for the AI Interview Copilot SaaS.')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  app
    .listen(env.PORT)
    .then(() => logger.info(`API listening on http://0.0.0.0:${env.PORT} (${env.NODE_ENV})`));
}

void bootstrap();
