import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { corsOriginList, uploadDirAbsolute } from './config/env';
import { healthRouter } from './routes/health';
import { clientRouter } from './routes/client';
import { adminAuthRouter } from './routes/adminAuth';
import { adminDashboardRouter } from './routes/adminDashboard';
import { adminLicensesRouter } from './routes/adminLicenses';
import { adminContentRouter } from './routes/adminContent';
import { adminUploadsRouter } from './routes/adminUploads';
import { errorHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (corsOriginList.includes('*') || corsOriginList.includes(origin)) {
          return cb(null, true);
        }
        return cb(null, true);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '4mb' }));

  // Rate limits
  const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      code: 'RATE_LIMITED',
      message: 'Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau 1 phút.',
    },
  });

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 240,
    standardHeaders: true,
    legacyHeaders: false,
  });

  // Static uploaded media (images, icons, audio)
  fs.mkdirSync(uploadDirAbsolute, { recursive: true });
  app.use('/uploads', express.static(uploadDirAbsolute, { maxAge: '7d' }));

  // Routes
  app.use('/api/health', healthRouter);
  app.use('/api/v1/client/license/verify', authLimiter);
  app.use('/api/v1/admin/auth/login', authLimiter);
  app.use('/api/v1', apiLimiter);

  app.use('/api/v1/client', clientRouter);
  app.use('/api/v1/admin/auth', adminAuthRouter);
  app.use('/api/v1/admin/dashboard', adminDashboardRouter);
  app.use('/api/v1/admin/licenses', adminLicensesRouter);
  app.use('/api/v1/admin/uploads', adminUploadsRouter);
  app.use('/api/v1/admin', adminContentRouter);

  // Serve built Admin Web SPA directly from Backend (supports single-URL Cloudflare/Ngrok Tunnel!)
  const adminDistDir = path.resolve(process.cwd(), '../admin-web/dist');
  if (fs.existsSync(path.join(adminDistDir, 'index.html'))) {
    app.use(express.static(adminDistDir, { maxAge: '7d' }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/ws')) {
        return next();
      }
      return res.sendFile(path.join(adminDistDir, 'index.html'));
    });
  }

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      code: 'ENDPOINT_NOT_FOUND',
      message: 'API endpoint không tồn tại.',
    });
  });

  app.use(errorHandler);

  return app;
}
