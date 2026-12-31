import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { loadPaymentConfig } from './config/payment.config';

async function bootstrap() {
  const logger = new Logger('PaymentBootstrap');
  const config = loadPaymentConfig();

  const app = await NestFactory.create(AppModule);
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Netverse3D – Payment & Entitlement Service API')
    .setDescription(
      'Module 5 (Tô Nguyễn Khải - 080206006982): Tạo đơn & mã QR PayOS Sandbox, xác thực HMAC Webhook chống cộng trùng, quản lý Rental Entitlements, Redpanda/Kafka Event Bus & Đối soát.',
    )
    .setVersion('2.0.0')
    .addServer(`http://localhost:${config.port}`, `Direct Payment Service (:${config.port})`)
    .addServer('http://localhost:8080/api/payments', 'Via API Gateway (:8080)')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);

  await app.listen(config.port);
  logger.log(`[payment-nest] running on http://localhost:${config.port}`);
  logger.log(`[payment-nest] Swagger UI available at http://localhost:${config.port}/docs`);
}

bootstrap();
