import { Logger, StandardSchemaValidationPipe, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  app.useGlobalPipes(
    new StandardSchemaValidationPipe(),
    // class-validator DTO'lari uchun (masalan, auth/dto)
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  // SIGTERM/SIGINT da onModuleDestroy chaqiriladi -> Prisma ulanishi yopiladi
  app.enableShutdownHooks();

  const config = new DocumentBuilder()
  .setTitle("User Api")
  .setDescription("Dunyo naqadar go'zal")
  .setVersion('1.0')
  .addBearerAuth()
  .build()

  const documentFactory = () => SwaggerModule.createDocument(app, config)
  SwaggerModule.setup('api', app, documentFactory)

  await app.listen(process.env.PORT ?? 3000);
  Logger.log("Swagger: http://localhost:3000/api")
}
await bootstrap();
