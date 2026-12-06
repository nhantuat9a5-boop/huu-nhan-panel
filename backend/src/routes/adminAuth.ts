import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { signAdminToken } from '../lib/jwt';
import { extractClientIp, recordActivity } from '../lib/activity';
import { requireAdmin } from '../middleware/auth';

export const adminAuthRouter = Router();

const loginSchema = z.object({
  identifier: z.string().trim().min(2, 'Vui lòng nhập tên đăng nhập hoặc email.'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự.'),
});

adminAuthRouter.post('/login', async (req, res, next) => {
  try {
    const { identifier, password } = loginSchema.parse(req.body);
    const ip = extractClientIp(req);

    const admin = await prisma.admin.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier.toLowerCase() }],
      },
    });

    if (!admin || !admin.isActive) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Tài khoản hoặc mật khẩu không chính xác.',
      });
    }

    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) {
      await recordActivity({
        actorType: 'ADMIN',
        actorId: admin.id,
        actorName: admin.username,
        action: 'ADMIN_LOGIN_FAILED',
        entityType: 'admin',
        entityId: admin.id,
        ipAddress: ip,
      });
      return res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Tài khoản hoặc mật khẩu không chính xác.',
      });
    }

    await prisma.admin.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    const token = signAdminToken({
      sub: admin.id,
      username: admin.username,
      role: admin.role,
    });

    await recordActivity({
      actorType: 'ADMIN',
      actorId: admin.id,
      actorName: admin.displayName,
      action: 'ADMIN_LOGIN_SUCCESS',
      entityType: 'admin',
      entityId: admin.id,
      ipAddress: ip,
    });

    return res.json({
      success: true,
      token,
      admin: {
        id: admin.id,
        username: admin.username,
        email: admin.email,
        displayName: admin.displayName,
        role: admin.role,
      },
    });
  } catch (err) {
    return next(err);
  }
});

adminAuthRouter.get('/me', requireAdmin, (req, res) => {
  return res.json({
    success: true,
    admin: req.admin,
  });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8, 'Mật khẩu mới tối thiểu 8 ký tự.'),
});

adminAuthRouter.post('/change-password', requireAdmin, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const admin = await prisma.admin.findUnique({ where: { id: req.admin!.id } });
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
    }

    const ok = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!ok) {
      return res.status(400).json({
        success: false,
        code: 'WRONG_PASSWORD',
        message: 'Mật khẩu hiện tại không đúng.',
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.admin.update({
      where: { id: admin.id },
      data: { passwordHash },
    });

    await recordActivity({
      actorType: 'ADMIN',
      actorId: admin.id,
      actorName: admin.displayName,
      action: 'ADMIN_PASSWORD_CHANGED',
      entityType: 'admin',
      entityId: admin.id,
      ipAddress: extractClientIp(req),
    });

    return res.json({ success: true, message: 'Đổi mật khẩu thành công.' });
  } catch (err) {
    return next(err);
  }
});
