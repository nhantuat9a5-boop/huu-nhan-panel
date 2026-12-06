import { ActorType, Prisma } from '@prisma/client';
import { prisma } from './prisma';

interface LogParams {
  actorType: ActorType;
  actorId?: string | null;
  actorName?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function recordActivity(params: LogParams): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        actorType: params.actorType,
        actorId: params.actorId ?? null,
        actorName: params.actorName ?? null,
        action: params.action,
        entityType: params.entityType ?? null,
        entityId: params.entityId ?? null,
        metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error('[ActivityLog] Failed to record activity:', err);
  }
}

export function extractClientIp(req: {
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
}): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}
