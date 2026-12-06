import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export interface AdminTokenPayload {
  sub: string;
  username: string;
  role: 'SUPER_ADMIN' | 'ADMIN';
  type: 'admin';
}

export interface ClientTokenPayload {
  sub: string; // activationId
  licenseId: string;
  userId: string;
  deviceId: string;
  versionId: string;
  versionCode: string;
  type: 'client';
}

export function signAdminToken(payload: Omit<AdminTokenPayload, 'type'>): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ADMIN_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ ...payload, type: 'admin' }, env.JWT_ADMIN_SECRET, options);
}

export function verifyAdminToken(token: string): AdminTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ADMIN_SECRET) as AdminTokenPayload;
  if (decoded.type !== 'admin') {
    throw new Error('Invalid token type');
  }
  return decoded;
}

export function signClientToken(payload: Omit<ClientTokenPayload, 'type'>): string {
  const options: SignOptions = {
    expiresIn: env.JWT_CLIENT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ ...payload, type: 'client' }, env.JWT_CLIENT_SECRET, options);
}

export function verifyClientToken(token: string): ClientTokenPayload {
  const decoded = jwt.verify(token, env.JWT_CLIENT_SECRET) as ClientTokenPayload;
  if (decoded.type !== 'client') {
    throw new Error('Invalid token type');
  }
  return decoded;
}
