import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAdmin } from '../middleware/auth';
import { extractClientIp, recordActivity } from '../lib/activity';
import { realtimeHub } from '../lib/ws';

export const adminContentRouter = Router();
adminContentRouter.use(requireAdmin);

const reorderSchema = z.object({
  orderedIds: z.array(z.string().uuid()).min(1),
});

// ============================================================================
// 1. PANEL FEATURES (TAB 01 — FUNCTIONS)
// ============================================================================
const ALLOWED_ACTION_TYPES = [
  'FPS_MONITOR',
  'CROSSHAIR_OVERLAY',
  'KEEP_SCREEN_ON',
  'BRIGHTNESS_BOOST',
  'DND_GAMING_MODE',
  'NETWORK_PING_HUD',
  'DEVICE_TEMP_HUD',
  'QUICK_LAUNCH_GAME',
  'CUSTOM_TOGGLE',
] as const;

const featureSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(500),
  category: z.string().trim().min(2).max(64).default('UTILITY'),
  actionType: z.enum(ALLOWED_ACTION_TYPES).default('CUSTOM_TOGGLE'),
  actionConfig: z.record(z.unknown()).optional(),
  iconUrl: z.string().trim().nullable().optional(),
  versionId: z.string().uuid().nullable().optional(),
  isEnabled: z.boolean().default(true),
  defaultState: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

adminContentRouter.get('/features', async (_req, res, next) => {
  try {
    const items = await prisma.panelFeature.findMany({
      include: { version: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return res.json({ success: true, items, allowedActionTypes: ALLOWED_ACTION_TYPES });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.post('/features', async (req, res, next) => {
  try {
    const input = featureSchema.parse(req.body);
    const count = await prisma.panelFeature.count();
    const item = await prisma.panelFeature.create({
      data: {
        name: input.name,
        description: input.description,
        category: input.category,
        actionType: input.actionType,
        actionConfig: (input.actionConfig ?? {}) as Prisma.InputJsonValue,
        iconUrl: input.iconUrl ?? null,
        versionId: input.versionId ?? null,
        isEnabled: input.isEnabled,
        defaultState: input.defaultState,
        sortOrder: input.sortOrder ?? count,
      },
      include: { version: true },
    });
    realtimeHub.broadcastConfigUpdate('features');
    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'FEATURE_CREATED',
      entityType: 'panel_feature',
      entityId: item.id,
      metadata: { name: item.name },
      ipAddress: extractClientIp(req),
    });
    return res.status(201).json({ success: true, item });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.patch('/features/reorder', async (req, res, next) => {
  try {
    const { orderedIds } = reorderSchema.parse(req.body);
    await prisma.$transaction(
      orderedIds.map((id, index) =>
        prisma.panelFeature.update({ where: { id }, data: { sortOrder: index } })
      )
    );
    realtimeHub.broadcastConfigUpdate('features');
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.patch('/features/:id', async (req, res, next) => {
  try {
    const input = featureSchema.partial().parse(req.body);
    const item = await prisma.panelFeature.update({
      where: { id: req.params.id },
      data: {
        ...input,
        actionConfig:
          input.actionConfig !== undefined
            ? (input.actionConfig as Prisma.InputJsonValue)
            : undefined,
      },
      include: { version: true },
    });
    realtimeHub.broadcastConfigUpdate('features');
    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'FEATURE_UPDATED',
      entityType: 'panel_feature',
      entityId: item.id,
      metadata: { name: item.name },
      ipAddress: extractClientIp(req),
    });
    return res.json({ success: true, item });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.delete('/features/:id', async (req, res, next) => {
  try {
    const deleted = await prisma.panelFeature.delete({ where: { id: req.params.id } });
    realtimeHub.broadcastConfigUpdate('features');
    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'FEATURE_DELETED',
      entityType: 'panel_feature',
      entityId: deleted.id,
      metadata: { name: deleted.name },
      ipAddress: extractClientIp(req),
    });
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// 2. MUSIC TRACKS (TAB 02 — MUSIC)
// ============================================================================
const musicSchema = z.object({
  title: z.string().trim().min(1).max(160),
  artist: z.string().trim().min(1).max(160),
  description: z.string().trim().max(500).nullable().optional(),
  audioUrl: z.string().trim().min(1),
  coverUrl: z.string().trim().nullable().optional(),
  durationSeconds: z.coerce.number().int().min(0).default(0),
  fileSizeBytes: z.coerce.number().int().min(0).default(0),
  mimeType: z.string().trim().max(80).default('audio/mpeg'),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

adminContentRouter.get('/music', async (_req, res, next) => {
  try {
    const items = await prisma.musicTrack.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return res.json({ success: true, items });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.post('/music', async (req, res, next) => {
  try {
    const input = musicSchema.parse(req.body);
    const count = await prisma.musicTrack.count();
    const item = await prisma.musicTrack.create({
      data: {
        ...input,
        description: input.description ?? null,
        coverUrl: input.coverUrl ?? null,
        sortOrder: input.sortOrder ?? count,
        uploadedByAdminId: req.admin!.id,
      },
    });
    realtimeHub.broadcastConfigUpdate('music');
    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'MUSIC_CREATED',
      entityType: 'music_track',
      entityId: item.id,
      metadata: { title: item.title, artist: item.artist },
      ipAddress: extractClientIp(req),
    });
    return res.status(201).json({ success: true, item });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.patch('/music/reorder', async (req, res, next) => {
  try {
    const { orderedIds } = reorderSchema.parse(req.body);
    await prisma.$transaction(
      orderedIds.map((id, index) =>
        prisma.musicTrack.update({ where: { id }, data: { sortOrder: index } })
      )
    );
    realtimeHub.broadcastConfigUpdate('music');
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.patch('/music/:id', async (req, res, next) => {
  try {
    const input = musicSchema.partial().parse(req.body);
    const item = await prisma.musicTrack.update({
      where: { id: req.params.id },
      data: input,
    });
    realtimeHub.broadcastConfigUpdate('music');
    return res.json({ success: true, item });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.delete('/music/:id', async (req, res, next) => {
  try {
    const deleted = await prisma.musicTrack.delete({ where: { id: req.params.id } });
    realtimeHub.broadcastConfigUpdate('music');
    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'MUSIC_DELETED',
      entityType: 'music_track',
      entityId: deleted.id,
      metadata: { title: deleted.title },
      ipAddress: extractClientIp(req),
    });
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// 3. ADMIN PROFILE (TAB 03 & APP PROFILE)
// ============================================================================
const customLinkSchema = z.object({
  label: z.string().trim().min(1).max(80),
  url: z.string().trim().url('Đường dẫn không hợp lệ.'),
  icon: z.string().trim().max(40).optional(),
});

const profileSchema = z.object({
  name: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(160),
  bio: z.string().trim().max(1500),
  avatarUrl: z.string().trim().nullable().optional(),
  coverUrl: z.string().trim().nullable().optional(),
  telegramUrl: z.string().trim().nullable().optional(),
  facebookUrl: z.string().trim().nullable().optional(),
  contactInfo: z.string().trim().max(500).nullable().optional(),
  customLinks: z.array(customLinkSchema).default([]),
});

adminContentRouter.get('/profile', async (_req, res, next) => {
  try {
    let profile = await prisma.adminProfile.findUnique({ where: { profileKey: 'main' } });
    if (!profile) {
      profile = await prisma.adminProfile.create({ data: { profileKey: 'main' } });
    }
    return res.json({ success: true, profile });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.put('/profile', async (req, res, next) => {
  try {
    const input = profileSchema.parse(req.body);
    const profile = await prisma.adminProfile.upsert({
      where: { profileKey: 'main' },
      update: {
        ...input,
        customLinks: input.customLinks as Prisma.InputJsonValue,
      },
      create: {
        profileKey: 'main',
        ...input,
        customLinks: input.customLinks as Prisma.InputJsonValue,
      },
    });
    realtimeHub.broadcastConfigUpdate('profile');
    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'PROFILE_UPDATED',
      entityType: 'admin_profile',
      entityId: profile.id,
      ipAddress: extractClientIp(req),
    });
    return res.json({ success: true, profile });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// 4. BOX GROUPS
// ============================================================================
const boxSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().min(2).max(600),
  avatarUrl: z.string().trim().nullable().optional(),
  joinUrl: z.string().trim().url('Đường dẫn tham gia BOX phải là URL hợp lệ.'),
  versionId: z.string().uuid().nullable().optional(),
  memberCountLabel: z.string().trim().max(64).nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

adminContentRouter.get('/boxes', async (_req, res, next) => {
  try {
    const items = await prisma.boxGroup.findMany({
      include: { version: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return res.json({ success: true, items });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.post('/boxes', async (req, res, next) => {
  try {
    const input = boxSchema.parse(req.body);
    const count = await prisma.boxGroup.count();
    const item = await prisma.boxGroup.create({
      data: {
        ...input,
        avatarUrl: input.avatarUrl ?? null,
        versionId: input.versionId ?? null,
        memberCountLabel: input.memberCountLabel ?? null,
        sortOrder: input.sortOrder ?? count,
      },
      include: { version: true },
    });
    realtimeHub.broadcastConfigUpdate('boxes');
    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'BOX_CREATED',
      entityType: 'box_group',
      entityId: item.id,
      metadata: { name: item.name },
      ipAddress: extractClientIp(req),
    });
    return res.status(201).json({ success: true, item });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.patch('/boxes/reorder', async (req, res, next) => {
  try {
    const { orderedIds } = reorderSchema.parse(req.body);
    await prisma.$transaction(
      orderedIds.map((id, index) =>
        prisma.boxGroup.update({ where: { id }, data: { sortOrder: index } })
      )
    );
    realtimeHub.broadcastConfigUpdate('boxes');
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.patch('/boxes/:id', async (req, res, next) => {
  try {
    const input = boxSchema.partial().parse(req.body);
    const item = await prisma.boxGroup.update({
      where: { id: req.params.id },
      data: input,
      include: { version: true },
    });
    realtimeHub.broadcastConfigUpdate('boxes');
    return res.json({ success: true, item });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.delete('/boxes/:id', async (req, res, next) => {
  try {
    await prisma.boxGroup.delete({ where: { id: req.params.id } });
    realtimeHub.broadcastConfigUpdate('boxes');
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// 5. PANEL CONFIG / APPEARANCE (PART 10.7 — NO APK REBUILD NEEDED)
// ============================================================================
const configSchema = z.object({
  appName: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().min(2).max(160),
  appVersionLabel: z.string().trim().min(1).max(32),
  logoUrl: z.string().trim().nullable().optional(),
  bannerUrl: z.string().trim().nullable().optional(),
  backgroundUrl: z.string().trim().nullable().optional(),
  panelBackgroundUrl: z.string().trim().nullable().optional(),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Màu chủ đạo phải là mã HEX (#RRGGBB).'),
  secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Màu phụ phải là mã HEX (#RRGGBB).'),
  homeTitle: z.string().trim().min(2).max(160),
  homeSubtitle: z.string().trim().max(500),
  noticeText: z.string().trim().max(1000),
  maintenanceMode: z.boolean().default(false),
  maintenanceMessage: z.string().trim().max(500).nullable().optional(),
});

adminContentRouter.get('/config', async (_req, res, next) => {
  try {
    let config = await prisma.panelConfig.findUnique({ where: { configKey: 'default' } });
    if (!config) {
      config = await prisma.panelConfig.create({ data: { configKey: 'default' } });
    }
    return res.json({ success: true, config });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.put('/config', async (req, res, next) => {
  try {
    const input = configSchema.parse(req.body);
    const config = await prisma.panelConfig.upsert({
      where: { configKey: 'default' },
      update: { ...input, updatedByAdminId: req.admin!.id },
      create: { configKey: 'default', ...input, updatedByAdminId: req.admin!.id },
    });
    realtimeHub.broadcastConfigUpdate('appearance');
    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'PANEL_CONFIG_UPDATED',
      entityType: 'panel_config',
      entityId: config.id,
      ipAddress: extractClientIp(req),
    });
    return res.json({ success: true, config });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// 6. APP VERSIONS (FF THƯỜNG, FF MAX, FF VN)
// ============================================================================
const versionUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  packageName: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(2).max(500).optional(),
  iconUrl: z.string().trim().nullable().optional(),
  coverImageUrl: z.string().trim().nullable().optional(),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

adminContentRouter.get('/versions', async (_req, res, next) => {
  try {
    const items = await prisma.appVersion.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { licenses: true, activations: true } } },
    });
    return res.json({ success: true, items });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.patch('/versions/:id', async (req, res, next) => {
  try {
    const input = versionUpdateSchema.parse(req.body);
    const item = await prisma.appVersion.update({
      where: { id: req.params.id },
      data: input,
    });
    realtimeHub.broadcastConfigUpdate('versions');
    return res.json({ success: true, item });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// 7. ANNOUNCEMENTS
// ============================================================================
const announcementSchema = z.object({
  title: z.string().trim().min(2).max(200),
  content: z.string().trim().min(2).max(2000),
  severity: z.enum(['INFO', 'SUCCESS', 'WARNING', 'URGENT']).default('INFO'),
  isActive: z.boolean().default(true),
  isPinned: z.boolean().default(false),
  startsAt: z.string().datetime().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

adminContentRouter.get('/announcements', async (_req, res, next) => {
  try {
    const items = await prisma.announcement.findMany({
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    });
    return res.json({ success: true, items });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.post('/announcements', async (req, res, next) => {
  try {
    const input = announcementSchema.parse(req.body);
    const item = await prisma.announcement.create({
      data: {
        title: input.title,
        content: input.content,
        severity: input.severity,
        isActive: input.isActive,
        isPinned: input.isPinned,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        createdByAdminId: req.admin!.id,
      },
    });
    realtimeHub.broadcast({ type: 'ANNOUNCEMENT_UPDATED', scope: 'announcements' });
    return res.status(201).json({ success: true, item });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.patch('/announcements/:id', async (req, res, next) => {
  try {
    const input = announcementSchema.partial().parse(req.body);
    const item = await prisma.announcement.update({
      where: { id: req.params.id },
      data: {
        ...input,
        startsAt:
          input.startsAt !== undefined ? (input.startsAt ? new Date(input.startsAt) : null) : undefined,
        expiresAt:
          input.expiresAt !== undefined
            ? input.expiresAt
              ? new Date(input.expiresAt)
              : null
            : undefined,
      },
    });
    realtimeHub.broadcast({ type: 'ANNOUNCEMENT_UPDATED', scope: 'announcements' });
    return res.json({ success: true, item });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.delete('/announcements/:id', async (req, res, next) => {
  try {
    await prisma.announcement.delete({ where: { id: req.params.id } });
    realtimeHub.broadcast({ type: 'ANNOUNCEMENT_UPDATED', scope: 'announcements' });
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// 8. USERS / DEVICES, ACTIVITY LOGS & BACKUP
// ============================================================================
adminContentRouter.get('/users', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where: Prisma.UserWhereInput = search
      ? {
          OR: [
            { deviceId: { contains: search, mode: 'insensitive' } },
            { deviceModel: { contains: search, mode: 'insensitive' } },
            { deviceName: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [total, items] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        include: {
          activations: {
            include: {
              license: { select: { keyCode: true, status: true, expiresAt: true } },
              version: { select: { name: true, code: true } },
            },
            orderBy: { activatedAt: 'desc' },
          },
        },
        orderBy: { lastSeenAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return res.json({
      success: true,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      items,
    });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.patch('/users/:id/ban', async (req, res, next) => {
  try {
    const schema = z.object({
      isBanned: z.boolean(),
      banReason: z.string().trim().max(300).nullable().optional(),
    });
    const input = schema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: {
        isBanned: input.isBanned,
        banReason: input.isBanned ? input.banReason || 'Bị khóa bởi ADMIN.' : null,
      },
    });
    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: input.isBanned ? 'USER_BANNED' : 'USER_UNBANNED',
      entityType: 'user',
      entityId: user.id,
      metadata: { deviceId: user.deviceId, reason: user.banReason },
      ipAddress: extractClientIp(req),
    });
    return res.json({ success: true, user });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.get('/logs', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const action = typeof req.query.action === 'string' ? req.query.action.trim() : '';

    const where: Prisma.ActivityLogWhereInput = action
      ? { action: { contains: action, mode: 'insensitive' } }
      : {};

    const [total, items] = await Promise.all([
      prisma.activityLog.count({ where }),
      prisma.activityLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return res.json({
      success: true,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      items,
    });
  } catch (err) {
    return next(err);
  }
});

adminContentRouter.get('/backup/export', async (req, res, next) => {
  try {
    const [versions, config, profile, features, musicTracks, boxGroups, announcements, licenses] =
      await Promise.all([
        prisma.appVersion.findMany({ orderBy: { sortOrder: 'asc' } }),
        prisma.panelConfig.findMany(),
        prisma.adminProfile.findMany(),
        prisma.panelFeature.findMany({ orderBy: { sortOrder: 'asc' } }),
        prisma.musicTrack.findMany({ orderBy: { sortOrder: 'asc' } }),
        prisma.boxGroup.findMany({ orderBy: { sortOrder: 'asc' } }),
        prisma.announcement.findMany({ orderBy: { createdAt: 'desc' } }),
        prisma.license.findMany({ orderBy: { createdAt: 'desc' } }),
      ]);

    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'BACKUP_EXPORTED',
      entityType: 'system',
      ipAddress: extractClientIp(req),
    });

    const filename = `huu-nhan-panel-backup-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.json({
      exportedAt: new Date().toISOString(),
      product: 'HỮU NHÂN PANEL',
      data: {
        versions,
        config,
        profile,
        features,
        musicTracks,
        boxGroups,
        announcements,
        licenses,
      },
    });
  } catch (err) {
    return next(err);
  }
});
