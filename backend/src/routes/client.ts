import { Request, Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { signClientToken } from '../lib/jwt';
import { computeExpirationDate, evaluateLicenseClock } from '../lib/license';
import { extractClientIp, recordActivity } from '../lib/activity';
import { requireClient } from '../middleware/auth';
import { env } from '../config/env';

export const clientRouter = Router();

function getPublicBaseUrl(req?: Request): string {
  if (env.PUBLIC_API_URL && env.PUBLIC_API_URL !== 'auto') {
    return env.PUBLIC_API_URL.replace(/\/+$/, '');
  }
  if (req) {
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
    if (host) return `${proto}://${host}`;
  }
  return 'http://localhost:4000';
}

function toAbsoluteUrl(url: string | null | undefined, req?: Request): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = getPublicBaseUrl(req);
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

function serializeConfig(
  config: {
    appName: string;
    subtitle: string;
    appVersionLabel: string;
    logoUrl: string | null;
    bannerUrl: string | null;
    backgroundUrl: string | null;
    panelBackgroundUrl: string | null;
    primaryColor: string;
    secondaryColor: string;
    homeTitle: string;
    homeSubtitle: string;
    noticeText: string;
    maintenanceMode: boolean;
    maintenanceMessage: string | null;
    updatedAt: Date;
  } | null,
  req?: Request
) {
  if (!config) {
    return {
      appName: 'HỮU NHÂN PANEL',
      subtitle: 'ADVANCED GAMING SYSTEM',
      appVersionLabel: 'v1.0.0',
      logoUrl: null,
      bannerUrl: null,
      backgroundUrl: null,
      panelBackgroundUrl: null,
      primaryColor: '#8B5CF6',
      secondaryColor: '#3B82F6',
      homeTitle: 'TRUNG TÂM ĐIỀU KHIỂN CAO CẤP',
      homeSubtitle: 'Đồng bộ thời gian thực cùng máy chủ HỮU NHÂN PANEL',
      noticeText: 'Hệ thống đang hoạt động ổn định.',
      maintenanceMode: false,
      maintenanceMessage: null,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    ...config,
    logoUrl: toAbsoluteUrl(config.logoUrl, req),
    bannerUrl: toAbsoluteUrl(config.bannerUrl, req),
    backgroundUrl: toAbsoluteUrl(config.backgroundUrl, req),
    panelBackgroundUrl: toAbsoluteUrl(config.panelBackgroundUrl, req),
    updatedAt: config.updatedAt.toISOString(),
  };
}

function serializeAdminProfile(
  profile: {
    name: string;
    title: string;
    bio: string;
    avatarUrl: string | null;
    coverUrl: string | null;
    telegramUrl: string | null;
    facebookUrl: string | null;
    contactInfo: string | null;
    customLinks: unknown;
  } | null,
  req?: Request
) {
  if (!profile) {
    return {
      name: 'HỮU NHÂN',
      title: 'Founder & Lead Developer',
      bio: 'Hệ thống điều khiển HỮU NHÂN PANEL chính thức.',
      avatarUrl: null,
      coverUrl: null,
      telegramUrl: null,
      facebookUrl: null,
      contactInfo: null,
      customLinks: [],
    };
  }
  return {
    ...profile,
    avatarUrl: toAbsoluteUrl(profile.avatarUrl, req),
    coverUrl: toAbsoluteUrl(profile.coverUrl, req),
    customLinks: Array.isArray(profile.customLinks) ? profile.customLinks : [],
  };
}

// 1. GET /api/v1/client/bootstrap — Splash & Version selection config
clientRouter.get('/bootstrap', async (req, res, next) => {
  try {
    const now = new Date();
    const [config, versions, adminProfile, announcements] = await Promise.all([
      prisma.panelConfig.findUnique({ where: { configKey: 'default' } }),
      prisma.appVersion.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.adminProfile.findUnique({ where: { profileKey: 'main' } }),
      prisma.announcement.findMany({
        where: {
          isActive: true,
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
          ],
        },
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        take: 10,
      }),
    ]);

    return res.json({
      success: true,
      serverTime: now.toISOString(),
      serverEpochMs: now.getTime(),
      config: serializeConfig(config, req),
      versions: versions.map((v) => ({
        id: v.id,
        code: v.code,
        name: v.name,
        packageName: v.packageName,
        description: v.description,
        iconUrl: toAbsoluteUrl(v.iconUrl, req),
        coverImageUrl: toAbsoluteUrl(v.coverImageUrl, req),
        accentColor: v.accentColor,
        sortOrder: v.sortOrder,
      })),
      adminProfile: serializeAdminProfile(adminProfile, req),
      announcements: announcements.map((a) => ({
        id: a.id,
        title: a.title,
        content: a.content,
        severity: a.severity,
        isPinned: a.isPinned,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// 2. POST /api/v1/client/license/verify — Real server-side License verification
const verifyLicenseSchema = z.object({
  keyCode: z.string().trim().min(3, 'Vui lòng nhập mã KEY hợp lệ.').max(128),
  versionCode: z.string().trim().min(2).max(32),
  deviceId: z.string().trim().min(4).max(128),
  deviceName: z.string().trim().max(160).optional(),
  deviceModel: z.string().trim().max(160).optional(),
  androidVersion: z.string().trim().max(64).optional(),
  appVersion: z.string().trim().max(64).optional(),
});

clientRouter.post('/license/verify', async (req, res, next) => {
  try {
    const input = verifyLicenseSchema.parse(req.body);
    const ip = extractClientIp(req);
    const now = new Date();
    const normalizedKey = input.keyCode.trim().toUpperCase();

    const targetVersion = await prisma.appVersion.findUnique({
      where: { code: input.versionCode },
    });

    if (!targetVersion || !targetVersion.isActive) {
      return res.status(404).json({
        success: false,
        code: 'VERSION_NOT_FOUND',
        message: 'Phiên bản ứng dụng không hợp lệ hoặc đang tạm ngưng.',
        serverTime: now.toISOString(),
        serverEpochMs: now.getTime(),
      });
    }

    const license = await prisma.license.findUnique({
      where: { keyCode: normalizedKey },
      include: {
        version: true,
        activations: {
          where: { isRevoked: false },
        },
      },
    });

    if (!license) {
      await recordActivity({
        actorType: 'USER',
        actorId: input.deviceId,
        actorName: input.deviceModel || input.deviceId,
        action: 'LICENSE_VERIFY_NOT_FOUND',
        entityType: 'license',
        metadata: { keyCode: normalizedKey, versionCode: input.versionCode },
        ipAddress: ip,
      });
      return res.status(404).json({
        success: false,
        code: 'KEY_NOT_FOUND',
        message: 'KEY không tồn tại trong hệ thống. Vui lòng kiểm tra lại.',
        serverTime: now.toISOString(),
        serverEpochMs: now.getTime(),
      });
    }

    if (license.status === 'LOCKED') {
      await recordActivity({
        actorType: 'USER',
        actorId: input.deviceId,
        action: 'LICENSE_VERIFY_LOCKED',
        entityType: 'license',
        entityId: license.id,
        metadata: { keyCode: license.keyCode },
        ipAddress: ip,
      });
      return res.status(403).json({
        success: false,
        code: 'KEY_LOCKED',
        message: license.lockedReason || 'KEY này đã bị ADMIN khóa.',
        lockedReason: license.lockedReason,
        serverTime: now.toISOString(),
        serverEpochMs: now.getTime(),
      });
    }

    if (!license.allVersions && license.versionId && license.versionId !== targetVersion.id) {
      return res.status(403).json({
        success: false,
        code: 'VERSION_MISMATCH',
        message: `KEY này chỉ dành cho phiên bản ${license.version?.name ?? 'khác'}, không khớp với ${targetVersion.name}.`,
        expectedVersion: license.version
          ? { code: license.version.code, name: license.version.name }
          : null,
        serverTime: now.toISOString(),
        serverEpochMs: now.getTime(),
      });
    }

    // Check expiration if already activated
    if (license.status === 'EXPIRED' || (license.expiresAt && license.expiresAt.getTime() <= now.getTime())) {
      if (license.status !== 'EXPIRED') {
        await prisma.license.update({
          where: { id: license.id },
          data: { status: 'EXPIRED' },
        });
      }
      return res.status(403).json({
        success: false,
        code: 'KEY_EXPIRED',
        message: 'KEY này đã hết hạn sử dụng. Vui lòng liên hệ ADMIN để gia hạn.',
        expiredAt: license.expiresAt?.toISOString() ?? null,
        serverTime: now.toISOString(),
        serverEpochMs: now.getTime(),
      });
    }

    // Upsert user device
    const user = await prisma.user.upsert({
      where: { deviceId: input.deviceId },
      update: {
        deviceName: input.deviceName ?? undefined,
        deviceModel: input.deviceModel ?? undefined,
        androidVersion: input.androidVersion ?? undefined,
        appVersion: input.appVersion ?? undefined,
        lastIp: ip,
        lastSeenAt: now,
      },
      create: {
        deviceId: input.deviceId,
        deviceName: input.deviceName ?? null,
        deviceModel: input.deviceModel ?? null,
        androidVersion: input.androidVersion ?? null,
        appVersion: input.appVersion ?? null,
        lastIp: ip,
        lastSeenAt: now,
      },
    });

    if (user.isBanned) {
      return res.status(403).json({
        success: false,
        code: 'USER_BANNED',
        message: user.banReason || 'Thiết bị của bạn đã bị ADMIN chặn truy cập.',
        serverTime: now.toISOString(),
        serverEpochMs: now.getTime(),
      });
    }

    // Check device slots
    const existingActivation = license.activations.find((a) => a.deviceId === input.deviceId);
    if (!existingActivation && license.activations.length >= license.maxDevices) {
      return res.status(403).json({
        success: false,
        code: 'DEVICE_LIMIT_REACHED',
        message: `KEY này đã đạt giới hạn tối đa ${license.maxDevices} thiết bị kích hoạt.`,
        serverTime: now.toISOString(),
        serverEpochMs: now.getTime(),
      });
    }

    // Activate on first use
    let updatedLicense = license;
    if (license.status === 'UNUSED' || !license.activatedAt) {
      const expiresAt = computeExpirationDate(now, license.durationType, license.durationHours);
      updatedLicense = await prisma.license.update({
        where: { id: license.id },
        data: {
          status: 'ACTIVE',
          activatedAt: now,
          expiresAt,
        },
        include: {
          version: true,
          activations: { where: { isRevoked: false } },
        },
      });
    }

    const activation = existingActivation
      ? await prisma.licenseActivation.update({
          where: { id: existingActivation.id },
          data: {
            versionId: targetVersion.id,
            ipAddress: ip,
            lastVerifiedAt: now,
          },
        })
      : await prisma.licenseActivation.create({
          data: {
            licenseId: updatedLicense.id,
            userId: user.id,
            versionId: targetVersion.id,
            deviceId: input.deviceId,
            ipAddress: ip,
            activatedAt: now,
            lastVerifiedAt: now,
          },
        });

    const token = signClientToken({
      sub: activation.id,
      licenseId: updatedLicense.id,
      userId: user.id,
      deviceId: input.deviceId,
      versionId: targetVersion.id,
      versionCode: targetVersion.code,
    });

    const clock = evaluateLicenseClock(updatedLicense, now);
    const [config, adminProfile] = await Promise.all([
      prisma.panelConfig.findUnique({ where: { configKey: 'default' } }),
      prisma.adminProfile.findUnique({ where: { profileKey: 'main' } }),
    ]);

    await recordActivity({
      actorType: 'USER',
      actorId: user.id,
      actorName: user.deviceModel || user.deviceId,
      action: 'LICENSE_VERIFIED',
      entityType: 'license',
      entityId: updatedLicense.id,
      metadata: {
        keyCode: updatedLicense.keyCode,
        versionCode: targetVersion.code,
        isPermanent: clock.isPermanent,
      },
      ipAddress: ip,
    });

    return res.json({
      success: true,
      code: 'KEY_VALID',
      message: 'Xác thực KEY thành công!',
      token,
      serverTime: clock.serverTime,
      serverEpochMs: clock.serverEpochMs,
      license: {
        id: updatedLicense.id,
        keyCode: updatedLicense.keyCode,
        label: updatedLicense.label,
        status: clock.isPermanent ? 'PERMANENT' : clock.effectiveStatus,
        durationType: updatedLicense.durationType,
        isPermanent: clock.isPermanent,
        activatedAt: updatedLicense.activatedAt?.toISOString() ?? now.toISOString(),
        expiresAt: updatedLicense.expiresAt?.toISOString() ?? null,
        remainingSeconds: clock.remainingSeconds,
        version: {
          id: targetVersion.id,
          code: targetVersion.code,
          name: targetVersion.name,
          packageName: targetVersion.packageName,
        },
      },
      panelName: config?.appName ?? 'HỮU NHÂN PANEL',
      adminProfile: serializeAdminProfile(adminProfile),
    });
  } catch (err) {
    return next(err);
  }
});

// 3. GET /api/v1/client/license/status — Live server-clock license check
clientRouter.get('/license/status', requireClient, async (req, res, next) => {
  try {
    const client = req.client!;
    const now = new Date();

    const [license, version, adminProfile, config] = await Promise.all([
      prisma.license.findUnique({ where: { id: client.licenseId } }),
      prisma.appVersion.findUnique({ where: { id: client.versionId } }),
      prisma.adminProfile.findUnique({ where: { profileKey: 'main' } }),
      prisma.panelConfig.findUnique({ where: { configKey: 'default' } }),
    ]);

    if (!license || !version) {
      return res.status(404).json({
        success: false,
        code: 'KEY_NOT_FOUND',
        message: 'KEY không còn tồn tại.',
      });
    }

    await prisma.licenseActivation.update({
      where: { id: client.activationId },
      data: { lastVerifiedAt: now },
    });

    const clock = evaluateLicenseClock(license, now);

    return res.json({
      success: true,
      serverTime: clock.serverTime,
      serverEpochMs: clock.serverEpochMs,
      panelName: config?.appName ?? 'HỮU NHÂN PANEL',
      license: {
        id: license.id,
        keyCode: license.keyCode,
        label: license.label,
        status: clock.isPermanent ? 'PERMANENT' : clock.effectiveStatus,
        durationType: license.durationType,
        isPermanent: clock.isPermanent,
        activatedAt: license.activatedAt?.toISOString() ?? null,
        expiresAt: license.expiresAt?.toISOString() ?? null,
        remainingSeconds: clock.remainingSeconds,
        version: {
          id: version.id,
          code: version.code,
          name: version.name,
          packageName: version.packageName,
        },
      },
      adminProfile: serializeAdminProfile(adminProfile),
    });
  } catch (err) {
    return next(err);
  }
});

// 4. GET /api/v1/client/panel/sync — Full synced payload for Home & Native Floating Panel
clientRouter.get('/panel/sync', requireClient, async (req, res, next) => {
  try {
    const client = req.client!;
    const now = new Date();

    const [license, version, config, features, musicTracks, adminProfile, boxGroups, announcements] =
      await Promise.all([
        prisma.license.findUnique({ where: { id: client.licenseId } }),
        prisma.appVersion.findUnique({ where: { id: client.versionId } }),
        prisma.panelConfig.findUnique({ where: { configKey: 'default' } }),
        prisma.panelFeature.findMany({
          where: {
            isEnabled: true,
            OR: [{ versionId: null }, { versionId: client.versionId }],
          },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        }),
        prisma.musicTrack.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        }),
        prisma.adminProfile.findUnique({ where: { profileKey: 'main' } }),
        prisma.boxGroup.findMany({
          where: {
            isActive: true,
            OR: [{ versionId: null }, { versionId: client.versionId }],
          },
          include: { version: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        }),
        prisma.announcement.findMany({
          where: {
            isActive: true,
            AND: [
              { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
              { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
            ],
          },
          orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
          take: 15,
        }),
      ]);

    if (!license || !version) {
      return res.status(404).json({
        success: false,
        code: 'KEY_NOT_FOUND',
        message: 'Không tìm thấy thông tin KEY.',
      });
    }

    const clock = evaluateLicenseClock(license, now);

    return res.json({
      success: true,
      serverTime: clock.serverTime,
      serverEpochMs: clock.serverEpochMs,
      config: serializeConfig(config, req),
      license: {
        id: license.id,
        keyCode: license.keyCode,
        label: license.label,
        status: clock.isPermanent ? 'PERMANENT' : clock.effectiveStatus,
        durationType: license.durationType,
        isPermanent: clock.isPermanent,
        activatedAt: license.activatedAt?.toISOString() ?? null,
        expiresAt: license.expiresAt?.toISOString() ?? null,
        remainingSeconds: clock.remainingSeconds,
        version: {
          id: version.id,
          code: version.code,
          name: version.name,
          packageName: version.packageName,
        },
      },
      features: features.map((f) => ({
        id: f.id,
        name: f.name,
        description: f.description,
        category: f.category,
        actionType: f.actionType,
        actionConfig: f.actionConfig,
        iconUrl: toAbsoluteUrl(f.iconUrl, req),
        defaultState: f.defaultState,
        sortOrder: f.sortOrder,
      })),
      musicTracks: musicTracks.map((m) => ({
        id: m.id,
        title: m.title,
        artist: m.artist,
        description: m.description,
        audioUrl: toAbsoluteUrl(m.audioUrl, req),
        coverUrl: toAbsoluteUrl(m.coverUrl, req),
        durationSeconds: m.durationSeconds,
        sortOrder: m.sortOrder,
      })),
      adminProfile: serializeAdminProfile(adminProfile, req),
      boxGroups: boxGroups.map((b) => ({
        id: b.id,
        name: b.name,
        description: b.description,
        avatarUrl: toAbsoluteUrl(b.avatarUrl, req),
        joinUrl: b.joinUrl,
        versionName: b.version?.name ?? 'TẤT CẢ PHIÊN BẢN',
        versionCode: b.version?.code ?? 'ALL',
        memberCountLabel: b.memberCountLabel,
        sortOrder: b.sortOrder,
      })),
      announcements: announcements.map((a) => ({
        id: a.id,
        title: a.title,
        content: a.content,
        severity: a.severity,
        isPinned: a.isPinned,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// 5. POST /api/v1/client/activity — Audit event from client overlay
const clientActivitySchema = z.object({
  action: z.string().trim().min(2).max(80),
  metadata: z.record(z.unknown()).optional(),
});

clientRouter.post('/activity', requireClient, async (req, res, next) => {
  try {
    const client = req.client!;
    const input = clientActivitySchema.parse(req.body);
    await recordActivity({
      actorType: 'USER',
      actorId: client.userId,
      actorName: client.deviceId,
      action: input.action,
      entityType: 'panel',
      entityId: client.licenseId,
      metadata: input.metadata ?? {},
      ipAddress: extractClientIp(req),
    });
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
});
