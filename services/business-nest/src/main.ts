import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { loadBusinessConfig } from './config/business.config';

async function bootstrap() {
  const logger = new Logger('BusinessBootstrap');
  const config = loadBusinessConfig();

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
    .setTitle('Netverse3D – Business Service API')
    .setDescription(
      'Business Service (NestJS) gồm 3 Sub-modules: Auth/User (Quốc Huy), Builder/Asset (Hoàng Anh), Café/Social/Packages (Phúc An).',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Nhập JWT Access Token (HS256) do Business Service phát hành',
      },
      'JWT-auth',
    )
    .addServer('http://localhost:4001', 'Direct Business Service (:4001)')
    .addServer('http://localhost:8080/api/business', 'Via API Gateway (:8080)')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  await app.listen(config.port);
  logger.log(`[business-nest] running on http://localhost:${config.port}`);
  logger.log(`[business-nest] Swagger UI available at http://localhost:${config.port}/docs`);
}

bootstrap();
