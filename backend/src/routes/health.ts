import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { realtimeHub } from '../lib/ws';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  const started = Date.now();
  let dbConnected = false;
  let dbLatencyMs = 0;

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbConnected = true;
    dbLatencyMs = Date.now() - started;
  } catch {
    dbConnected = false;
  }

  const mem = process.memoryUsage();
  res.status(dbConnected ? 200 : 503).json({
    success: dbConnected,
    status: dbConnected ? 'ONLINE' : 'DEGRADED',
    serverTime: new Date().toISOString(),
    serverEpochMs: Date.now(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      connected: dbConnected,
      latencyMs: dbLatencyMs,
    },
    realtime: {
      connectedClients: realtimeHub.getConnectedCount(),
    },
    memory: {
      rssMb: Math.round(mem.rss / 1024 / 1024),
      heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
    },
  });
});
