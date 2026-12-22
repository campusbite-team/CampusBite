import 'reflect-metadata';
import {
  BadRequestException,
  ValidationPipe,
  VersioningType,
  type ValidationError,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { NotificationWorker } from './modules/notifications/notification.worker';

function validationFields(
  errors: ValidationError[],
  prefix = '',
): { field: string; message: string }[] {
  return errors.flatMap(({ property, constraints, children }) => {
    const field = prefix + (property ?? 'root');
    const nested = validationFields(children ?? [], field + '.');
    const message = Object.values(constraints ?? {})[0];
    return message ? [{ field, message }, ...nested] : nested;
  });
}

async function bootstrap() {
  // Never forward raw Prisma exceptions or request data to hosting logs.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    ...(process.env.NODE_ENV === 'production' ? { logger: false, abortOnError: false } : {}),
  });
  // Express resolves req.ip from the socket and the trusted end of X-Forwarded-For.
  // Leave direct clients untrusted unless the operator explicitly configures ingress.
  const proxy = process.env.TRUST_PROXY?.trim();
  if (proxy && proxy !== '0') {
    app.set('trust proxy', proxy === '1' ? 1 : proxy.split(',').map((ip) => ip.trim()));
  }
  app.enableShutdownHooks();
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, prefix: 'v', defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      validationError: { target: false, value: false },
      exceptionFactory: (errors) =>
        new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'Dữ liệu không hợp lệ.',
          errors: validationFields(errors),
        }),
    }),
  );
  app.enableCors({ exposedHeaders: ['X-CampusBite-Commit'] });

  const config = new DocumentBuilder()
    .setTitle('CampusBite API')
    .setDescription(
      'Đăng nhập ở POST /auth/login. Dùng accessToken trong Authorize. Quyền sinh viên và quán lấy từ phiên. Xem docs/api/issue-18.md.',
    )
    .addBearerAuth()
    .setVersion('1.1.0')
    .addTag('Khách hàng (Sinh viên)', 'Luồng đặt món của sinh viên')
    .addTag('Cửa hàng', 'Luồng tiếp nhận và xử lý đơn của từng quán')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: 'CampusBite API Docs',
    swaggerOptions: {
      tryItOutEnabled: true,
      docExpansion: 'list',
      filter: true,
      displayRequestDuration: true,
      persistAuthorization: false,
      tagsSorter: 'alpha',
    },
  });

  app.getHttpAdapter().get('/', (_req, res) => res.redirect('/docs'));

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, process.env.API_HOST ?? '0.0.0.0');
  const url = await app.getUrl();
  app.get(NotificationWorker).start();
  process.send?.({ url });
  console.log(`CampusBite API v1 listening on port ${new URL(url).port}`);
}

bootstrap().catch(() => {
  console.error('CampusBite startup failed. Check the environment and listening port.');
  process.exit(1);
});
