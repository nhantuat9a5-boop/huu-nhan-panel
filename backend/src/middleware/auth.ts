import { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { verifyAdminToken, verifyClientToken } from '../lib/jwt';
import { evaluateLicenseClock } from '../lib/license';

export interface AuthenticatedAdmin {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: 'SUPER_ADMIN' | 'ADMIN';
}

export interface AuthenticatedClient {
  activationId: string;
  licenseId: string;
  userId: string;
  deviceId: string;
  versionId: string;
  versionCode: string;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
      client?: AuthenticatedClient;
    }
  }
}

function extractBearer(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const token = extractBearer(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        code: 'UNAUTHORIZED',
        message: 'Yêu cầu đăng nhập quản trị viên.',
      });
    }

    const payload = verifyAdminToken(token);
    const admin = await prisma.admin.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        username: true,
        email: true,
        displayName: true,
        role: true,
        isActive: true,
      },
    });

    if (!admin || !admin.isActive) {
      return res.status(401).json({
        success: false,
        code: 'ADMIN_INACTIVE',
        message: 'Tài khoản quản trị không tồn tại hoặc đã bị vô hiệu hóa.',
      });
    }

    req.admin = {
      id: admin.id,
      username: admin.username,
      email: admin.email,
      displayName: admin.displayName,
      role: admin.role,
    };

    return next();
  } catch {
    return res.status(401).json({
      success: false,
      code: 'INVALID_TOKEN',
      message: 'Phiên đăng nhập quản trị đã hết hạn hoặc không hợp lệ.',
    });
  }
}

export async function requireClient(req: Request, res: Response, next: NextFunction) {
  try {
    const token = extractBearer(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        code: 'UNAUTHORIZED',
        message: 'Thiếu mã phiên xác thực thiết bị.',
      });
    }

    const payload = verifyClientToken(token);

    const activation = await prisma.licenseActivation.findUnique({
      where: { id: payload.sub },
      include: {
        license: true,
        user: true,
      },
    });

    if (!activation || activation.isRevoked || !activation.license) {
      return res.status(401).json({
        success: false,
        code: 'SESSION_REVOKED',
        message: 'Phiên kích hoạt đã bị thu hồi. Vui lòng nhập lại KEY.',
      });
    }

    if (activation.user.isBanned) {
      return res.status(403).json({
        success: false,
        code: 'USER_BANNED',
        message: activation.user.banReason || 'Thiết bị của bạn đã bị khóa bởi ADMIN.',
      });
    }

    const clock = evaluateLicenseClock(activation.license);
    if (clock.effectiveStatus === 'LOCKED') {
      return res.status(403).json({
        success: false,
        code: 'KEY_LOCKED',
        message: activation.license.lockedReason || 'KEY đã bị ADMIN khóa.',
      });
    }

    if (clock.effectiveStatus === 'EXPIRED') {
      if (activation.license.status !== 'EXPIRED') {
        await prisma.license.update({
          where: { id: activation.license.id },
          data: { status: 'EXPIRED' },
        });
      }
      return res.status(403).json({
        success: false,
        code: 'KEY_EXPIRED',
        message: 'KEY của bạn đã hết hạn sử dụng.',
      });
    }

    req.client = {
      activationId: activation.id,
      licenseId: activation.licenseId,
      userId: activation.userId,
      deviceId: activation.deviceId,
      versionId: activation.versionId,
      versionCode: payload.versionCode,
    };

    return next();
  } catch {
    return res.status(401).json({
      success: false,
      code: 'INVALID_CLIENT_TOKEN',
      message: 'Phiên thiết bị không hợp lệ hoặc đã hết hạn.',
    });
  }
}
