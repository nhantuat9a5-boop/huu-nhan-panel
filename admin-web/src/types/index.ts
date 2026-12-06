export interface AdminUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: 'SUPER_ADMIN' | 'ADMIN';
}

export interface AppVersion {
  id: string;
  code: string;
  name: string;
  packageName: string;
  description: string;
  iconUrl: string | null;
  coverImageUrl: string | null;
  accentColor: string;
  isActive: boolean;
  sortOrder: number;
  _count?: {
    licenses: number;
    activations: number;
  };
}

export type LicenseDurationType =
  | 'ONE_DAY'
  | 'SEVEN_DAYS'
  | 'THIRTY_DAYS'
  | 'NINETY_DAYS'
  | 'PERMANENT'
  | 'CUSTOM';

export type LicenseStatus = 'UNUSED' | 'ACTIVE' | 'EXPIRED' | 'LOCKED';

export interface LicenseActivation {
  id: string;
  deviceId: string;
  ipAddress: string | null;
  activatedAt: string;
  lastVerifiedAt: string;
  user?: {
    id: string;
    deviceId: string;
    deviceModel: string | null;
    lastSeenAt: string;
  };
}

export interface LicenseItem {
  id: string;
  keyCode: string;
  label: string | null;
  versionId: string | null;
  allVersions: boolean;
  durationType: LicenseDurationType;
  durationHours: number | null;
  maxDevices: number;
  status: LicenseStatus;
  activatedAt: string | null;
  expiresAt: string | null;
  lockedReason: string | null;
  notes: string | null;
  createdAt: string;
  version?: AppVersion | null;
  activations?: LicenseActivation[];
}

export interface PanelFeature {
  id: string;
  name: string;
  description: string;
  category: string;
  actionType: string;
  actionConfig: Record<string, unknown>;
  iconUrl: string | null;
  versionId: string | null;
  isEnabled: boolean;
  defaultState: boolean;
  sortOrder: number;
  version?: AppVersion | null;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  description: string | null;
  audioUrl: string;
  coverUrl: string | null;
  durationSeconds: number;
  fileSizeBytes: number;
  mimeType: string;
  isActive: boolean;
  sortOrder: number;
}

export interface CustomLink {
  label: string;
  url: string;
  icon?: string;
}

export interface AdminProfile {
  id: string;
  name: string;
  title: string;
  bio: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  telegramUrl: string | null;
  facebookUrl: string | null;
  contactInfo: string | null;
  customLinks: CustomLink[];
}

export interface BoxGroup {
  id: string;
  name: string;
  description: string;
  avatarUrl: string | null;
  joinUrl: string;
  versionId: string | null;
  memberCountLabel: string | null;
  isActive: boolean;
  sortOrder: number;
  version?: AppVersion | null;
}

export interface PanelConfig {
  id: string;
  appName: string;
  subtitle: string;
  appVersionLabel: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  backgroundUrl: string | null;
  panelBackgroundUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  homeTitle: string;
  homeSubtitle: string;
  noticeText: string;
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  severity: 'INFO' | 'SUCCESS' | 'WARNING' | 'URGENT';
  isActive: boolean;
  isPinned: boolean;
  createdAt: string;
}

export interface DeviceUser {
  id: string;
  deviceId: string;
  deviceName: string | null;
  deviceModel: string | null;
  androidVersion: string | null;
  appVersion: string | null;
  lastIp: string | null;
  isBanned: boolean;
  banReason: string | null;
  lastSeenAt: string;
  createdAt: string;
  activations: Array<{
    id: string;
    activatedAt: string;
    license: { keyCode: string; status: LicenseStatus; expiresAt: string | null };
    version: { name: string; code: string };
  }>;
}

export interface ActivityLogItem {
  id: string;
  actorType: 'ADMIN' | 'USER' | 'SYSTEM';
  actorName: string | null;
  action: string;
  entityType: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

export interface DashboardData {
  serverTime: string;
  stats: {
    totalKeys: number;
    activeKeys: number;
    unusedKeys: number;
    expiredKeys: number;
    lockedKeys: number;
    permanentKeys: number;
    totalUsers: number;
    totalActivations: number;
    featuresCount: number;
    tracksCount: number;
    boxesCount: number;
  };
  serverStatus: {
    status: string;
    uptimeSeconds: number;
    dbLatencyMs: number;
    wsConnectedClients: number;
    memoryRssMb: number;
    heapUsedMb: number;
  };
  charts: {
    dailyActivity: Array<{ date: string; activations: number; keysCreated: number }>;
    versionDistribution: Array<{
      id: string;
      code: string;
      name: string;
      accentColor: string;
      licenses: number;
      activations: number;
    }>;
  };
  recentActivity: ActivityLogItem[];
}
