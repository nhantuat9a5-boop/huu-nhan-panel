import crypto from 'crypto';
import { LicenseDurationType, LicenseStatus } from '@prisma/client';

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateLicenseKey(prefix = 'HNP'): string {
  const cleanPrefix = prefix
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8) || 'HNP';

  const segment = (len: number) => {
    const bytes = crypto.randomBytes(len);
    let out = '';
    for (let i = 0; i < len; i++) {
      out += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
    }
    return out;
  };

  return `${cleanPrefix}-${segment(4)}-${segment(4)}-${segment(4)}`;
}

export function resolveDurationHours(
  durationType: LicenseDurationType,
  customHours?: number | null
): number | null {
  switch (durationType) {
    case 'ONE_DAY':
      return 24;
    case 'SEVEN_DAYS':
      return 24 * 7;
    case 'THIRTY_DAYS':
      return 24 * 30;
    case 'NINETY_DAYS':
      return 24 * 90;
    case 'PERMANENT':
      return null;
    case 'CUSTOM':
      if (!customHours || customHours < 1) {
        throw new Error('Thời hạn tùy chỉnh phải lớn hơn hoặc bằng 1 giờ.');
      }
      return customHours;
    default:
      return 24 * 30;
  }
}

export function computeExpirationDate(
  activatedAt: Date,
  durationType: LicenseDurationType,
  durationHours?: number | null
): Date | null {
  const hours = resolveDurationHours(durationType, durationHours);
  if (hours === null) return null;
  return new Date(activatedAt.getTime() + hours * 3600 * 1000);
}

export interface LicenseClockSummary {
  isPermanent: boolean;
  effectiveStatus: LicenseStatus;
  remainingSeconds: number | null;
  serverTime: string;
  serverEpochMs: number;
}

export function evaluateLicenseClock(
  license: {
    status: LicenseStatus;
    durationType: LicenseDurationType;
    expiresAt: Date | null;
  },
  now = new Date()
): LicenseClockSummary {
  const isPermanent = license.durationType === 'PERMANENT' || license.expiresAt === null;
  const serverEpochMs = now.getTime();
  const serverTime = now.toISOString();

  if (license.status === 'LOCKED') {
    return {
      isPermanent,
      effectiveStatus: 'LOCKED',
      remainingSeconds: 0,
      serverTime,
      serverEpochMs,
    };
  }

  if (license.status === 'UNUSED') {
    return {
      isPermanent,
      effectiveStatus: 'UNUSED',
      remainingSeconds: isPermanent ? null : 0,
      serverTime,
      serverEpochMs,
    };
  }

  if (isPermanent) {
    return {
      isPermanent: true,
      effectiveStatus: 'ACTIVE',
      remainingSeconds: null,
      serverTime,
      serverEpochMs,
    };
  }

  const diffMs = license.expiresAt!.getTime() - serverEpochMs;
  if (diffMs <= 0) {
    return {
      isPermanent: false,
      effectiveStatus: 'EXPIRED',
      remainingSeconds: 0,
      serverTime,
      serverEpochMs,
    };
  }

  return {
    isPermanent: false,
    effectiveStatus: 'ACTIVE',
    remainingSeconds: Math.floor(diffMs / 1000),
    serverTime,
    serverEpochMs,
  };
}
