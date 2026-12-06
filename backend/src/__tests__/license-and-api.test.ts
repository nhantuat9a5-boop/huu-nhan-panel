import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.JWT_ADMIN_SECRET = 'test_admin_secret_1234567890abcdef';
process.env.JWT_CLIENT_SECRET = 'test_client_secret_1234567890abcdef';

const mockPrisma = vi.hoisted(() => ({
  appVersion: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  license: {
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
  },
  user: {
    upsert: vi.fn(),
    count: vi.fn(),
  },
  licenseActivation: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  },
  panelConfig: {
    findUnique: vi.fn(),
  },
  panelFeature: {
    findMany: vi.fn(),
  },
  musicTrack: {
    findMany: vi.fn(),
  },
  adminProfile: {
    findUnique: vi.fn(),
  },
  boxGroup: {
    findMany: vi.fn(),
  },
  announcement: {
    findMany: vi.fn(),
  },
  admin: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  activityLog: {
    create: vi.fn(),
  },
  $queryRaw: vi.fn(),
}));

vi.mock('../lib/prisma', () => ({
  prisma: mockPrisma,
}));

import {
  computeExpirationDate,
  evaluateLicenseClock,
  generateLicenseKey,
  resolveDurationHours,
} from '../lib/license';
import { createApp } from '../app';

describe('HỮU NHÂN PANEL — License Engine & API Verification (Part 14D)', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.activityLog.create.mockResolvedValue({ id: 'log-1' });
  });

  it('generates formatted keys and resolves durations accurately', () => {
    const key = generateLicenseKey('HNP');
    expect(key).toMatch(/^HNP-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    expect(resolveDurationHours('ONE_DAY')).toBe(24);
    expect(resolveDurationHours('SEVEN_DAYS')).toBe(168);
    expect(resolveDurationHours('THIRTY_DAYS')).toBe(720);
    expect(resolveDurationHours('NINETY_DAYS')).toBe(2160);
    expect(resolveDurationHours('PERMANENT')).toBeNull();
    expect(resolveDurationHours('CUSTOM', 48)).toBe(48);

    const start = new Date('2026-01-01T00:00:00.000Z');
    const exp = computeExpirationDate(start, 'ONE_DAY');
    expect(exp?.toISOString()).toBe('2026-01-02T00:00:00.000Z');
    expect(computeExpirationDate(start, 'PERMANENT')).toBeNull();
  });

  it('evaluates server-authoritative clock for active, expired, locked, and permanent keys', () => {
    const now = new Date('2026-06-01T12:00:00.000Z');

    const active = evaluateLicenseClock(
      {
        status: 'ACTIVE',
        durationType: 'ONE_DAY',
        expiresAt: new Date('2026-06-01T13:00:00.000Z'),
      },
      now
    );
    expect(active.effectiveStatus).toBe('ACTIVE');
    expect(active.isPermanent).toBe(false);
    expect(active.remainingSeconds).toBe(3600);

    const expired = evaluateLicenseClock(
      {
        status: 'ACTIVE',
        durationType: 'ONE_DAY',
        expiresAt: new Date('2026-06-01T11:59:59.000Z'),
      },
      now
    );
    expect(expired.effectiveStatus).toBe('EXPIRED');
    expect(expired.remainingSeconds).toBe(0);

    const locked = evaluateLicenseClock(
      {
        status: 'LOCKED',
        durationType: 'PERMANENT',
        expiresAt: null,
      },
      now
    );
    expect(locked.effectiveStatus).toBe('LOCKED');

    const permanent = evaluateLicenseClock(
      {
        status: 'ACTIVE',
        durationType: 'PERMANENT',
        expiresAt: null,
      },
      now
    );
    expect(permanent.effectiveStatus).toBe('ACTIVE');
    expect(permanent.isPermanent).toBe(true);
    expect(permanent.remainingSeconds).toBeNull();
  });

  it('returns KEY_NOT_FOUND when verifying a non-existent key', async () => {
    mockPrisma.appVersion.findUnique.mockResolvedValue({
      id: 'ver-1',
      code: 'FF_NORMAL',
      name: 'FREE FIRE THƯỜNG',
      packageName: 'com.dts.freefireth',
      isActive: true,
    });
    mockPrisma.license.findUnique.mockResolvedValue(null);

    const res = await request(app).post('/api/v1/client/license/verify').send({
      keyCode: 'HNP-FAKE-0000-0000',
      versionCode: 'FF_NORMAL',
      deviceId: 'dev-123456',
    });

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('KEY_NOT_FOUND');
  });

  it('returns KEY_LOCKED when admin has locked the key', async () => {
    mockPrisma.appVersion.findUnique.mockResolvedValue({
      id: 'ver-1',
      code: 'FF_NORMAL',
      name: 'FREE FIRE THƯỜNG',
      isActive: true,
    });
    mockPrisma.license.findUnique.mockResolvedValue({
      id: 'lic-locked',
      keyCode: 'HNP-LOCK-1111-2222',
      status: 'LOCKED',
      lockedReason: 'Vi phạm quy định',
      allVersions: true,
      activations: [],
    });

    const res = await request(app).post('/api/v1/client/license/verify').send({
      keyCode: 'HNP-LOCK-1111-2222',
      versionCode: 'FF_NORMAL',
      deviceId: 'dev-123456',
    });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('KEY_LOCKED');
    expect(res.body.lockedReason).toBe('Vi phạm quy định');
  });

  it('returns KEY_EXPIRED when key is past its expiration timestamp', async () => {
    mockPrisma.appVersion.findUnique.mockResolvedValue({
      id: 'ver-1',
      code: 'FF_MAX',
      name: 'FREE FIRE MAX',
      isActive: true,
    });
    mockPrisma.license.findUnique.mockResolvedValue({
      id: 'lic-exp',
      keyCode: 'HNP-EXPD-1111-2222',
      status: 'ACTIVE',
      durationType: 'ONE_DAY',
      expiresAt: new Date(Date.now() - 60_000),
      allVersions: true,
      activations: [],
    });
    mockPrisma.license.update.mockResolvedValue({});

    const res = await request(app).post('/api/v1/client/license/verify').send({
      keyCode: 'HNP-EXPD-1111-2222',
      versionCode: 'FF_MAX',
      deviceId: 'dev-123456',
    });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('KEY_EXPIRED');
  });

  it('returns VERSION_MISMATCH when key belongs to a different Free Fire version', async () => {
    mockPrisma.appVersion.findUnique.mockResolvedValue({
      id: 'ver-vn',
      code: 'FF_VN',
      name: 'FREE FIRE VN',
      isActive: true,
    });
    mockPrisma.license.findUnique.mockResolvedValue({
      id: 'lic-max',
      keyCode: 'HNP-MAX1-1111-2222',
      status: 'UNUSED',
      durationType: 'THIRTY_DAYS',
      allVersions: false,
      versionId: 'ver-max',
      version: { code: 'FF_MAX', name: 'FREE FIRE MAX' },
      activations: [],
    });

    const res = await request(app).post('/api/v1/client/license/verify').send({
      keyCode: 'HNP-MAX1-1111-2222',
      versionCode: 'FF_VN',
      deviceId: 'dev-123456',
    });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('VERSION_MISMATCH');
  });

  it('activates a valid key, returns serverTime + signed token, and supports /panel/sync', async () => {
    const futureExpiry = new Date(Date.now() + 7 * 24 * 3600 * 1000);
    mockPrisma.appVersion.findUnique.mockResolvedValue({
      id: 'ver-normal',
      code: 'FF_NORMAL',
      name: 'FREE FIRE THƯỜNG',
      packageName: 'com.dts.freefireth',
      isActive: true,
    });
    mockPrisma.license.findUnique.mockResolvedValue({
      id: 'lic-valid',
      keyCode: 'HNP-GOOD-9999-8888',
      label: 'VIP 7 Days',
      status: 'UNUSED',
      durationType: 'SEVEN_DAYS',
      durationHours: 168,
      maxDevices: 1,
      allVersions: true,
      versionId: null,
      activatedAt: null,
      expiresAt: null,
      activations: [],
    });
    mockPrisma.user.upsert.mockResolvedValue({
      id: 'user-1',
      deviceId: 'dev-android-01',
      deviceModel: 'Samsung S24',
      isBanned: false,
    });
    mockPrisma.license.update.mockResolvedValue({
      id: 'lic-valid',
      keyCode: 'HNP-GOOD-9999-8888',
      label: 'VIP 7 Days',
      status: 'ACTIVE',
      durationType: 'SEVEN_DAYS',
      activatedAt: new Date(),
      expiresAt: futureExpiry,
      activations: [],
    });
    mockPrisma.licenseActivation.create.mockResolvedValue({
      id: 'act-1',
      licenseId: 'lic-valid',
      userId: 'user-1',
      versionId: 'ver-normal',
      deviceId: 'dev-android-01',
    });
    mockPrisma.panelConfig.findUnique.mockResolvedValue({
      appName: 'HỮU NHÂN PANEL',
      subtitle: 'ADVANCED GAMING SYSTEM',
      appVersionLabel: 'v1.0.0',
      logoUrl: null,
      bannerUrl: null,
      backgroundUrl: null,
      panelBackgroundUrl: null,
      primaryColor: '#8B5CF6',
      secondaryColor: '#3B82F6',
      homeTitle: 'CONTROL CENTER',
      homeSubtitle: 'Realtime Sync',
      noticeText: 'OK',
      maintenanceMode: false,
      maintenanceMessage: null,
      updatedAt: new Date(),
    });
    mockPrisma.adminProfile.findUnique.mockResolvedValue({
      name: 'HỮU NHÂN',
      title: 'Founder',
      bio: 'Admin Bio',
      avatarUrl: null,
      coverUrl: null,
      telegramUrl: 'https://t.me/huunhan',
      facebookUrl: null,
      contactInfo: null,
      customLinks: [],
    });

    const verifyRes = await request(app).post('/api/v1/client/license/verify').send({
      keyCode: 'HNP-GOOD-9999-8888',
      versionCode: 'FF_NORMAL',
      deviceId: 'dev-android-01',
      deviceModel: 'Samsung S24',
    });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.code).toBe('KEY_VALID');
    expect(verifyRes.body.token).toBeTruthy();
    expect(verifyRes.body.serverEpochMs).toBeGreaterThan(0);
    expect(verifyRes.body.license.remainingSeconds).toBeGreaterThan(6 * 24 * 3600);

    // Now test /api/v1/client/panel/sync with the returned token
    mockPrisma.licenseActivation.findUnique.mockResolvedValue({
      id: 'act-1',
      licenseId: 'lic-valid',
      userId: 'user-1',
      versionId: 'ver-normal',
      deviceId: 'dev-android-01',
      isRevoked: false,
      user: { id: 'user-1', isBanned: false },
      license: {
        id: 'lic-valid',
        keyCode: 'HNP-GOOD-9999-8888',
        status: 'ACTIVE',
        durationType: 'SEVEN_DAYS',
        expiresAt: futureExpiry,
      },
    });
    mockPrisma.license.findUnique.mockResolvedValue({
      id: 'lic-valid',
      keyCode: 'HNP-GOOD-9999-8888',
      label: 'VIP 7 Days',
      status: 'ACTIVE',
      durationType: 'SEVEN_DAYS',
      activatedAt: new Date(),
      expiresAt: futureExpiry,
    });
    mockPrisma.panelFeature.findMany.mockResolvedValue([
      {
        id: 'feat-1',
        name: 'HUD FPS',
        description: 'FPS counter',
        category: 'HIỆU NĂNG',
        actionType: 'FPS_MONITOR',
        actionConfig: {},
        iconUrl: null,
        defaultState: false,
        sortOrder: 0,
      },
    ]);
    mockPrisma.musicTrack.findMany.mockResolvedValue([
      {
        id: 'track-1',
        title: 'Cyber Night',
        artist: 'HN Studio',
        description: null,
        audioUrl: '/uploads/audio/test.mp3',
        coverUrl: null,
        durationSeconds: 180,
        sortOrder: 0,
      },
    ]);
    mockPrisma.boxGroup.findMany.mockResolvedValue([]);
    mockPrisma.announcement.findMany.mockResolvedValue([]);

    const syncRes = await request(app)
      .get('/api/v1/client/panel/sync')
      .set('Authorization', `Bearer ${verifyRes.body.token}`);

    expect(syncRes.status).toBe(200);
    expect(syncRes.body.features).toHaveLength(1);
    expect(syncRes.body.musicTracks).toHaveLength(1);
    expect(syncRes.body.adminProfile.name).toBe('HỮU NHÂN');
  });

  it('authenticates admin login with bcrypt and issues valid JWT', async () => {
    const hash = await bcrypt.hash('SuperSecurePass2026!', 10);
    mockPrisma.admin.findFirst.mockResolvedValue({
      id: 'adm-1',
      username: 'huunhan',
      email: 'admin@huunhan.vn',
      displayName: 'Hữu Nhân',
      role: 'SUPER_ADMIN',
      isActive: true,
      passwordHash: hash,
    });
    mockPrisma.admin.update.mockResolvedValue({});

    const res = await request(app).post('/api/v1/admin/auth/login').send({
      identifier: 'huunhan',
      password: 'SuperSecurePass2026!',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.admin.username).toBe('huunhan');
  });
});
