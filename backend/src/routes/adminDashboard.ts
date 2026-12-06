import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireAdmin } from '../middleware/auth';
import { realtimeHub } from '../lib/ws';

export const adminDashboardRouter = Router();

adminDashboardRouter.use(requireAdmin);

adminDashboardRouter.get('/', async (_req, res, next) => {
  try {
    const now = new Date();
    const dbCheckStart = Date.now();

    // Sync any expired ACTIVE keys in DB first so counts are strictly accurate
    await prisma.license.updateMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { lte: now },
      },
      data: { status: 'EXPIRED' },
    });

    const fourteenDaysAgo = new Date(now.getTime() - 13 * 24 * 3600 * 1000);
    fourteenDaysAgo.setUTCHours(0, 0, 0, 0);

    const [
      totalKeys,
      activeKeys,
      unusedKeys,
      expiredKeys,
      lockedKeys,
      permanentKeys,
      totalUsers,
      totalActivations,
      recentLogs,
      recentActivations,
      recentLicenses,
      versions,
      featuresCount,
      tracksCount,
      boxesCount,
    ] = await Promise.all([
      prisma.license.count(),
      prisma.license.count({ where: { status: 'ACTIVE' } }),
      prisma.license.count({ where: { status: 'UNUSED' } }),
      prisma.license.count({ where: { status: 'EXPIRED' } }),
      prisma.license.count({ where: { status: 'LOCKED' } }),
      prisma.license.count({ where: { durationType: 'PERMANENT' } }),
      prisma.user.count(),
      prisma.licenseActivation.count(),
      prisma.activityLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      prisma.licenseActivation.findMany({
        where: { activatedAt: { gte: fourteenDaysAgo } },
        select: { activatedAt: true, versionId: true },
      }),
      prisma.license.findMany({
        where: { createdAt: { gte: fourteenDaysAgo } },
        select: { createdAt: true },
      }),
      prisma.appVersion.findMany({
        orderBy: { sortOrder: 'asc' },
        include: {
          _count: { select: { licenses: true, activations: true } },
        },
      }),
      prisma.panelFeature.count(),
      prisma.musicTrack.count(),
      prisma.boxGroup.count(),
    ]);

    const dbLatencyMs = Date.now() - dbCheckStart;

    // Build 14-day daily timeline
    const dayMap = new Map<string, { date: string; activations: number; keysCreated: number }>();
    for (let i = 0; i < 14; i++) {
      const d = new Date(fourteenDaysAgo.getTime() + i * 24 * 3600 * 1000);
      const key = d.toISOString().slice(0, 10);
      dayMap.set(key, { date: key, activations: 0, keysCreated: 0 });
    }
    for (const act of recentActivations) {
      const key = act.activatedAt.toISOString().slice(0, 10);
      const bucket = dayMap.get(key);
      if (bucket) bucket.activations += 1;
    }
    for (const lic of recentLicenses) {
      const key = lic.createdAt.toISOString().slice(0, 10);
      const bucket = dayMap.get(key);
      if (bucket) bucket.keysCreated += 1;
    }

    const mem = process.memoryUsage();

    return res.json({
      success: true,
      serverTime: now.toISOString(),
      stats: {
        totalKeys,
        activeKeys,
        unusedKeys,
        expiredKeys,
        lockedKeys,
        permanentKeys,
        totalUsers,
        totalActivations,
        featuresCount,
        tracksCount,
        boxesCount,
      },
      serverStatus: {
        status: 'ONLINE',
        uptimeSeconds: Math.floor(process.uptime()),
        dbLatencyMs,
        wsConnectedClients: realtimeHub.getConnectedCount(),
        memoryRssMb: Math.round(mem.rss / 1024 / 1024),
        heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      },
      charts: {
        dailyActivity: Array.from(dayMap.values()),
        versionDistribution: versions.map((v) => ({
          id: v.id,
          code: v.code,
          name: v.name,
          accentColor: v.accentColor,
          licenses: v._count.licenses,
          activations: v._count.activations,
        })),
      },
      recentActivity: recentLogs,
    });
  } catch (err) {
    return next(err);
  }
});
