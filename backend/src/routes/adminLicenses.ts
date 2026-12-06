import { Router } from 'express';
import { LicenseDurationType, LicenseStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAdmin } from '../middleware/auth';
import { generateLicenseKey, resolveDurationHours } from '../lib/license';
import { extractClientIp, recordActivity } from '../lib/activity';
import { realtimeHub } from '../lib/ws';

export const adminLicensesRouter = Router();
adminLicensesRouter.use(requireAdmin);

const durationEnum = z.enum([
  'ONE_DAY',
  'SEVEN_DAYS',
  'THIRTY_DAYS',
  'NINETY_DAYS',
  'PERMANENT',
  'CUSTOM',
]);

// GET /api/v1/admin/licenses — Filter, search, paginate
adminLicensesRouter.get('/', async (req, res, next) => {
  try {
    const now = new Date();
    // Auto-expire overdue ACTIVE licenses
    await prisma.license.updateMany({
      where: { status: 'ACTIVE', expiresAt: { lte: now } },
      data: { status: 'EXPIRED' },
    });

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const versionId = typeof req.query.versionId === 'string' ? req.query.versionId.trim() : '';
    const durationType =
      typeof req.query.durationType === 'string' ? req.query.durationType.trim() : '';

    const where: Prisma.LicenseWhereInput = {};
    if (search) {
      where.OR = [
        { keyCode: { contains: search, mode: 'insensitive' } },
        { label: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (status && ['UNUSED', 'ACTIVE', 'EXPIRED', 'LOCKED'].includes(status)) {
      where.status = status as LicenseStatus;
    }
    if (versionId === 'ALL') {
      where.allVersions = true;
    } else if (versionId) {
      where.versionId = versionId;
    }
    if (
      durationType &&
      ['ONE_DAY', 'SEVEN_DAYS', 'THIRTY_DAYS', 'NINETY_DAYS', 'PERMANENT', 'CUSTOM'].includes(
        durationType
      )
    ) {
      where.durationType = durationType as LicenseDurationType;
    }

    const [total, items] = await Promise.all([
      prisma.license.count({ where }),
      prisma.license.findMany({
        where,
        include: {
          version: true,
          createdByAdmin: { select: { id: true, displayName: true, username: true } },
          activations: {
            where: { isRevoked: false },
            include: {
              user: { select: { id: true, deviceId: true, deviceModel: true, lastSeenAt: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return res.json({
      success: true,
      serverTime: now.toISOString(),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      items,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/admin/licenses — Create single license
const createLicenseSchema = z.object({
  keyCode: z.string().trim().min(4).max(128).optional(),
  prefix: z.string().trim().max(12).optional(),
  label: z.string().trim().max(160).optional(),
  versionId: z.string().uuid().nullable().optional(),
  allVersions: z.boolean().default(false),
  durationType: durationEnum.default('THIRTY_DAYS'),
  durationHours: z.coerce.number().int().min(1).max(24 * 3650).nullable().optional(),
  maxDevices: z.coerce.number().int().min(1).max(100).default(1),
  notes: z.string().trim().max(500).optional(),
});

adminLicensesRouter.post('/', async (req, res, next) => {
  try {
    const input = createLicenseSchema.parse(req.body);
    const hours = resolveDurationHours(input.durationType, input.durationHours);
    const keyCode = input.keyCode
      ? input.keyCode.toUpperCase().replace(/\s+/g, '-')
      : generateLicenseKey(input.prefix || 'HNP');

    const license = await prisma.license.create({
      data: {
        keyCode,
        label: input.label || null,
        versionId: input.allVersions ? null : input.versionId || null,
        allVersions: input.allVersions || !input.versionId,
        durationType: input.durationType,
        durationHours: hours,
        maxDevices: input.maxDevices,
        notes: input.notes || null,
        createdByAdminId: req.admin!.id,
      },
      include: { version: true },
    });

    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'LICENSE_CREATED',
      entityType: 'license',
      entityId: license.id,
      metadata: {
        keyCode: license.keyCode,
        durationType: license.durationType,
        allVersions: license.allVersions,
      },
      ipAddress: extractClientIp(req),
    });

    return res.status(201).json({ success: true, license });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/admin/licenses/bulk — Bulk create keys
const bulkCreateSchema = z.object({
  count: z.coerce.number().int().min(1).max(500),
  prefix: z.string().trim().max(12).default('HNP'),
  label: z.string().trim().max(160).optional(),
  versionId: z.string().uuid().nullable().optional(),
  allVersions: z.boolean().default(false),
  durationType: durationEnum.default('THIRTY_DAYS'),
  durationHours: z.coerce.number().int().min(1).max(24 * 3650).nullable().optional(),
  maxDevices: z.coerce.number().int().min(1).max(100).default(1),
  notes: z.string().trim().max(500).optional(),
});

adminLicensesRouter.post('/bulk', async (req, res, next) => {
  try {
    const input = bulkCreateSchema.parse(req.body);
    const hours = resolveDurationHours(input.durationType, input.durationHours);

    const keySet = new Set<string>();
    while (keySet.size < input.count) {
      keySet.add(generateLicenseKey(input.prefix));
    }

    const keysArray = Array.from(keySet);
    const dataToCreate = keysArray.map((keyCode) => ({
      keyCode,
      label: input.label || null,
      versionId: input.allVersions ? null : input.versionId || null,
      allVersions: input.allVersions || !input.versionId,
      durationType: input.durationType,
      durationHours: hours,
      maxDevices: input.maxDevices,
      notes: input.notes || null,
      createdByAdminId: req.admin!.id,
    }));

    await prisma.license.createMany({ data: dataToCreate, skipDuplicates: true });

    const created = await prisma.license.findMany({
      where: { keyCode: { in: keysArray } },
      include: { version: true },
      orderBy: { createdAt: 'desc' },
    });

    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'LICENSE_BULK_CREATED',
      entityType: 'license',
      metadata: {
        count: created.length,
        prefix: input.prefix,
        durationType: input.durationType,
      },
      ipAddress: extractClientIp(req),
    });

    return res.status(201).json({
      success: true,
      count: created.length,
      items: created,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/admin/licenses/:id — Update license metadata/expiry
const updateLicenseSchema = z.object({
  label: z.string().trim().max(160).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  maxDevices: z.coerce.number().int().min(1).max(100).optional(),
  versionId: z.string().uuid().nullable().optional(),
  allVersions: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

adminLicensesRouter.patch('/:id', async (req, res, next) => {
  try {
    const input = updateLicenseSchema.parse(req.body);
    const updated = await prisma.license.update({
      where: { id: req.params.id },
      data: {
        label: input.label !== undefined ? input.label : undefined,
        notes: input.notes !== undefined ? input.notes : undefined,
        maxDevices: input.maxDevices,
        allVersions: input.allVersions,
        versionId: input.allVersions ? null : input.versionId,
        expiresAt:
          input.expiresAt !== undefined
            ? input.expiresAt
              ? new Date(input.expiresAt)
              : null
            : undefined,
      },
      include: { version: true },
    });

    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'LICENSE_UPDATED',
      entityType: 'license',
      entityId: updated.id,
      metadata: { keyCode: updated.keyCode },
      ipAddress: extractClientIp(req),
    });

    return res.json({ success: true, license: updated });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/admin/licenses/:id/lock — Lock key + instant WS revocation
const lockSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

adminLicensesRouter.post('/:id/lock', async (req, res, next) => {
  try {
    const { reason } = lockSchema.parse(req.body ?? {});
    const updated = await prisma.license.update({
      where: { id: req.params.id },
      data: {
        status: 'LOCKED',
        lockedReason: reason || 'KEY đã bị ADMIN khóa.',
      },
    });

    realtimeHub.broadcastLicenseRevoked(updated.id, updated.lockedReason || undefined);

    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'LICENSE_LOCKED',
      entityType: 'license',
      entityId: updated.id,
      metadata: { keyCode: updated.keyCode, reason: updated.lockedReason },
      ipAddress: extractClientIp(req),
    });

    return res.json({ success: true, license: updated });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/admin/licenses/:id/unlock — Unlock key
adminLicensesRouter.post('/:id/unlock', async (req, res, next) => {
  try {
    const existing = await prisma.license.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy KEY.' });
    }

    const now = new Date();
    let restoredStatus: LicenseStatus = 'UNUSED';
    if (existing.activatedAt) {
      if (existing.durationType === 'PERMANENT' || !existing.expiresAt || existing.expiresAt > now) {
        restoredStatus = 'ACTIVE';
      } else {
        restoredStatus = 'EXPIRED';
      }
    }

    const updated = await prisma.license.update({
      where: { id: existing.id },
      data: {
        status: restoredStatus,
        lockedReason: null,
      },
    });

    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'LICENSE_UNLOCKED',
      entityType: 'license',
      entityId: updated.id,
      metadata: { keyCode: updated.keyCode, restoredStatus },
      ipAddress: extractClientIp(req),
    });

    return res.json({ success: true, license: updated });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/v1/admin/licenses/:id — Permanently delete key
adminLicensesRouter.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await prisma.license.delete({
      where: { id: req.params.id },
    });

    realtimeHub.broadcastLicenseRevoked(deleted.id, 'KEY đã bị xóa khỏi hệ thống.');

    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'LICENSE_DELETED',
      entityType: 'license',
      entityId: deleted.id,
      metadata: { keyCode: deleted.keyCode },
      ipAddress: extractClientIp(req),
    });

    return res.json({ success: true, message: 'Đã xóa KEY thành công.' });
  } catch (err) {
    return next(err);
  }
});
