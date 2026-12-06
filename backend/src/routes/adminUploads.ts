import { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { AssetType } from '@prisma/client';
import { env, uploadDirAbsolute } from '../config/env';
import { prisma } from '../lib/prisma';
import { requireAdmin } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { extractClientIp, recordActivity } from '../lib/activity';

export const adminUploadsRouter = Router();
adminUploadsRouter.use(requireAdmin);

const IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

const AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/webm',
]);

function ensureSubdir(sub: string): string {
  const full = path.join(uploadDirAbsolute, sub);
  fs.mkdirSync(full, { recursive: true });
  return full;
}

function makeUploader(subdir: string, allowedMimes: Set<string>, maxMb: number) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, ensureSubdir(subdir));
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '';
      const id = crypto.randomBytes(12).toString('hex');
      cb(null, `${Date.now()}-${id}${ext}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: maxMb * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!allowedMimes.has(file.mimetype)) {
        return cb(
          new AppError(
            400,
            'UNSUPPORTED_MEDIA_TYPE',
            `Định dạng tệp "${file.mimetype}" không được hỗ trợ.`
          )
        );
      }
      return cb(null, true);
    },
  });
}

const imageUpload = makeUploader('images', IMAGE_MIMES, env.MAX_IMAGE_SIZE_MB);
const audioUpload = makeUploader('audio', AUDIO_MIMES, env.MAX_AUDIO_SIZE_MB);

function resolveAssetType(raw: unknown, fallback: AssetType): AssetType {
  if (
    typeof raw === 'string' &&
    ['IMAGE', 'ICON', 'AUDIO', 'BANNER', 'AVATAR', 'BACKGROUND'].includes(raw.toUpperCase())
  ) {
    return raw.toUpperCase() as AssetType;
  }
  return fallback;
}

adminUploadsRouter.post('/image', imageUpload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError(400, 'NO_FILE', 'Vui lòng chọn tệp hình ảnh để tải lên.');
    }

    const publicUrl = `/uploads/images/${req.file.filename}`;
    const assetType = resolveAssetType(req.body?.assetType, 'IMAGE');

    const asset = await prisma.uploadedAsset.create({
      data: {
        originalName: req.file.originalname,
        storedName: req.file.filename,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        assetType,
        storagePath: req.file.path,
        publicUrl,
        uploadedByAdminId: req.admin!.id,
      },
    });

    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'ASSET_UPLOADED',
      entityType: 'uploaded_asset',
      entityId: asset.id,
      metadata: { assetType, originalName: asset.originalName, sizeBytes: asset.sizeBytes },
      ipAddress: extractClientIp(req),
    });

    return res.status(201).json({ success: true, asset });
  } catch (err) {
    return next(err);
  }
});

adminUploadsRouter.post('/audio', audioUpload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError(400, 'NO_FILE', 'Vui lòng chọn tệp âm thanh để tải lên.');
    }

    const publicUrl = `/uploads/audio/${req.file.filename}`;

    const asset = await prisma.uploadedAsset.create({
      data: {
        originalName: req.file.originalname,
        storedName: req.file.filename,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        assetType: 'AUDIO',
        storagePath: req.file.path,
        publicUrl,
        uploadedByAdminId: req.admin!.id,
      },
    });

    await recordActivity({
      actorType: 'ADMIN',
      actorId: req.admin!.id,
      actorName: req.admin!.displayName,
      action: 'AUDIO_UPLOADED',
      entityType: 'uploaded_asset',
      entityId: asset.id,
      metadata: { originalName: asset.originalName, sizeBytes: asset.sizeBytes },
      ipAddress: extractClientIp(req),
    });

    return res.status(201).json({ success: true, asset });
  } catch (err) {
    return next(err);
  }
});

adminUploadsRouter.get('/', async (_req, res, next) => {
  try {
    const items = await prisma.uploadedAsset.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return res.json({ success: true, items });
  } catch (err) {
    return next(err);
  }
});

adminUploadsRouter.delete('/:id', async (req, res, next) => {
  try {
    const asset = await prisma.uploadedAsset.delete({ where: { id: req.params.id } });
    if (asset.storagePath && fs.existsSync(asset.storagePath)) {
      fs.unlinkSync(asset.storagePath);
    }
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
});
