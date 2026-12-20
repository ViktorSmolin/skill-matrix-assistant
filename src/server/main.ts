#!/usr/bin/env node
import { startServer } from './app.js';
import { loadServerConfig } from './config.js';

async function main(): Promise<void> {
  try {
    const config = loadServerConfig();
    const app = await startServer(config);
    const address = app.server.address();
    const location =
      address && typeof address === 'object'
        ? `http://${config.host}:${address.port}`
        : `${config.host}:${config.port}`;
    app.log.info(`Сервер запущен: ${location}`);

    let isClosing = false;
    const shutdown = async (signal: string): Promise<void> => {
      if (isClosing) return;
      isClosing = true;
      app.log.info(`Получен ${signal}, остановка сервера`);
      try {
        await app.close();
        process.exitCode = 0;
      } catch (error) {
        console.error(`Ошибка остановки сервера: ${error instanceof Error ? error.message : String(error)}`);
        process.exitCode = 1;
      }
    };

    process.once('SIGTERM', () => {
      void shutdown('SIGTERM');
    });
    process.once('SIGINT', () => {
      void shutdown('SIGINT');
    });
  } catch (error) {
    console.error(`Ошибка запуска сервера: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

void main();
