import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { loadAdminConfig } from './config/admin.config';

async function bootstrap() {
  const logger = new Logger('AdminBootstrap');
  const config = loadAdminConfig();

  const app = await NestFactory.create(AppModule);
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Netverse3D – Admin & Moderation Service API')
    .setDescription(
      'Admin Service (NestJS) – Kiểm duyệt tiệm/asset, quản lý tài khoản, cấu hình quota, Audit Logs (Quốc Huy) & Đối soát/Giám sát hệ thống (Tô Nguyễn Khải). Toàn bộ API trừ /health yêu cầu JWT với role === ADMIN.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Nhập JWT Access Token (HS256) của tài khoản có role === ADMIN',
      },
      'JWT-auth',
    )
    .addServer('http://localhost:4003', 'Direct Admin Service (:4003)')
    .addServer('http://localhost:8080/api/admin', 'Via API Gateway (:8080)')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  await app.listen(config.port);
  logger.log(`[admin-nest] running on http://localhost:${config.port}`);
  logger.log(`[admin-nest] Swagger UI available at http://localhost:${config.port}/docs`);
}

bootstrap();
