import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { StudyController } from './study.controller.js';
import { StudyService } from './study.service.js';

@Module({ controllers: [StudyController], providers: [StudyService] })
class AppModule {}

const app = await NestFactory.create<NestExpressApplication>(AppModule, { abortOnError: false });
app.enableShutdownHooks(['SIGINT', 'SIGTERM']);
app.use((request: IncomingMessage, response: ServerResponse, next: () => void) => {
  const path = request.url?.split('?')[0];
  if (path === '/api' || path?.startsWith('/api/')) response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy',
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https:; connect-src 'self'; base-uri 'none'; form-action 'none'");
  next();
});
app.useStaticAssets(fileURLToPath(new URL('../client', import.meta.url)));

const port = Number(process.env.PORT ?? 4179);
const host = process.env.HOST || '127.0.0.1';
try {
  await app.listen(port, host);
  console.info('Effective Java running at %s (PID %s)', await app.getUrl(), process.pid);
} catch (error) {
  await app.close();
  console.error((error as NodeJS.ErrnoException).code === 'EADDRINUSE'
    ? 'Port ' + port + ' is in use. Set PORT to an available port.'
    : error);
  process.exitCode = 1;
}
