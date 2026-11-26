import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AppModule } from './app.module.js';

const port = Number(process.env.PORT ?? 4179);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error('PORT must be an integer between 0 and 65535.');
}
const host = process.env.HOST || '127.0.0.1';
const origins = (process.env.CORS_ORIGINS ?? '').split(',').map(origin => origin.trim()).filter(Boolean);

const app = await NestFactory.create<NestExpressApplication>(AppModule, { abortOnError: false });
app.disable('x-powered-by');
app.enableShutdownHooks(['SIGINT', 'SIGTERM']);
if (origins.length) app.enableCors({ origin: origins, methods: ['GET', 'HEAD'] });
app.use((_request: IncomingMessage, response: ServerResponse, next: () => void) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

try {
  await app.listen(port, host);
  console.info('Effective Java API running at %s (PID %s)', await app.getUrl(), process.pid);
} catch (error) {
  await app.close();
  console.error((error as NodeJS.ErrnoException).code === 'EADDRINUSE'
    ? 'Port ' + port + ' is in use. Set PORT to an available port.'
    : error);
  process.exitCode = 1;
}
