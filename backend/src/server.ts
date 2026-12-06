import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { realtimeHub } from './lib/ws';

async function bootstrap() {
  const app = createApp();
  const server = http.createServer(app);
  realtimeHub.attach(server);

  server.listen(env.PORT, env.HOST, () => {
    console.log(`[HỮU NHÂN PANEL API] Running on http://${env.HOST}:${env.PORT}`);
    console.log(`[HỮU NHÂN PANEL WS]  Realtime WebSocket attached at /ws`);
  });

  const shutdown = async (signal: string) => {
    console.log(`\n[HỮU NHÂN PANEL API] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[HỮU NHÂN PANEL API] Failed to start:', err);
  process.exit(1);
});
