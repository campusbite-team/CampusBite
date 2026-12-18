import 'reflect-metadata';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { NotificationWorker } from './modules/notifications/notification.worker';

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
      [
        'API MVP cho ứng dụng đặt đồ ăn CampusBite (Làng Đại học). Phiên bản: **v1**.',
        '',
        '**2 nhóm API:**',
        '- **Khách hàng (Sinh viên):** xem quán, xem thực đơn, tạo đơn, theo dõi trạng thái, huỷ đơn.',
        '- **Cửa hàng:** nhận/từ chối đơn, báo món sẵn sàng, hoàn tất đơn, quản lý thực đơn và trạng thái mở cửa. Mọi route đều nằm dưới `/api/v1/shops/{shopId}` — `shopId` là mã quán lấy từ `GET /api/v1/restaurants` (demo: `R01`, `R02`, `R03`).',
        '',
        '**Demo:** tạo đơn ở nhóm Khách hàng → mở nhóm Cửa hàng → `accept` → `ready` → `complete` → quay lại `GET /api/v1/demo/orders/{id}` để xem lịch sử trạng thái.',
        '',
        'GET /orders và GET /orders/{orderId} đọc PostgreSQL và yêu cầu Bearer token sinh viên. Đơn demo lưu riêng trong RAM, chưa có xác thực.',
      ].join('\n'),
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
      persistAuthorization: true,
      tagsSorter: 'alpha',
    },
  });

  app.getHttpAdapter().get('/', (_req, res) => res.redirect('/docs'));

  const port = Number(process.env.PORT) || 3000;
  await app.listen(port, '0.0.0.0');
  app.get(NotificationWorker).start();
  console.log(`CampusBite API v1 đang chạy: http://localhost:${port}/docs`);
}

bootstrap();
