import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const context = await NestFactory.createApplicationContext(AppModule);
  context.enableShutdownHooks();
  Logger.log('Worker foundation is ready; analysis processors are deferred to Phase 3.', 'Worker');
}

void bootstrap();
