import 'reflect-metadata';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NotificationWorker } from './modules/notifications/notification.worker';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, prefix: 'v', defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.enableCors();

  const config = new DocumentBuilder()
    .setTitle('CampusBite API')
    .setDescription(
      'Đơn sinh viên dùng Bearer JWT và PostgreSQL. Route quán vẫn dùng shopId demo. PENDING → PREPARING → DELIVERING → ARRIVED → COMPLETED. Xem docs/api/issue-16.md và OpenAPI 1.1.0 để đối chiếu. Đối soát QR dùng Bearer demo local, các thao tác quán khác dùng /shops/{shopId}.',
    )
    .setVersion('1.0')
    .addBearerAuth()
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
  app.get(NotificationWorker).start();
  process.send?.({ url: await app.getUrl() });
  console.log(
    `CampusBite API v1 đang chạy: http://localhost:${app.getHttpServer().address().port}/docs`,
  );
}

bootstrap();
