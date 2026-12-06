-- ============================================================================
-- HỮU NHÂN PANEL — Initial PostgreSQL Migration (All 13 Core Tables)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums
DO $$ BEGIN
  CREATE TYPE admin_role AS ENUM ('SUPER_ADMIN', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE license_duration_type AS ENUM ('ONE_DAY', 'SEVEN_DAYS', 'THIRTY_DAYS', 'NINETY_DAYS', 'PERMANENT', 'CUSTOM');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE license_status AS ENUM ('UNUSED', 'ACTIVE', 'EXPIRED', 'LOCKED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE announcement_severity AS ENUM ('INFO', 'SUCCESS', 'WARNING', 'URGENT');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE asset_type AS ENUM ('IMAGE', 'ICON', 'AUDIO', 'BANNER', 'AVATAR', 'BACKGROUND');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE actor_type AS ENUM ('ADMIN', 'USER', 'SYSTEM');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- 1. admins
CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(64) NOT NULL UNIQUE,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  role admin_role NOT NULL DEFAULT 'ADMIN',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id VARCHAR(128) NOT NULL UNIQUE,
  device_name VARCHAR(160),
  device_model VARCHAR(160),
  android_version VARCHAR(64),
  app_version VARCHAR(64),
  last_ip VARCHAR(64),
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  ban_reason TEXT,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. app_versions
CREATE TABLE IF NOT EXISTS app_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  package_name VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  icon_url TEXT,
  cover_image_url TEXT,
  accent_color VARCHAR(16) NOT NULL DEFAULT '#8B5CF6',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. licenses
CREATE TABLE IF NOT EXISTS licenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key_code VARCHAR(128) NOT NULL UNIQUE,
  label VARCHAR(160),
  version_id UUID REFERENCES app_versions(id) ON DELETE SET NULL,
  all_versions BOOLEAN NOT NULL DEFAULT FALSE,
  duration_type license_duration_type NOT NULL DEFAULT 'THIRTY_DAYS',
  duration_hours INTEGER,
  max_devices INTEGER NOT NULL DEFAULT 1,
  status license_status NOT NULL DEFAULT 'UNUSED',
  activated_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  locked_reason TEXT,
  notes TEXT,
  created_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_licenses_status ON licenses(status);
CREATE INDEX IF NOT EXISTS idx_licenses_version_id ON licenses(version_id);
CREATE INDEX IF NOT EXISTS idx_licenses_expires_at ON licenses(expires_at);

-- 5. license_activations
CREATE TABLE IF NOT EXISTS license_activations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  license_id UUID NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version_id UUID NOT NULL REFERENCES app_versions(id) ON DELETE RESTRICT,
  device_id VARCHAR(128) NOT NULL,
  ip_address VARCHAR(64),
  activated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (license_id, device_id)
);

CREATE INDEX IF NOT EXISTS idx_activations_license_id ON license_activations(license_id);
CREATE INDEX IF NOT EXISTS idx_activations_user_id ON license_activations(user_id);

-- 6. panel_configs
CREATE TABLE IF NOT EXISTS panel_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  config_key VARCHAR(64) NOT NULL UNIQUE DEFAULT 'default',
  app_name VARCHAR(120) NOT NULL DEFAULT 'HỮU NHÂN PANEL',
  subtitle VARCHAR(160) NOT NULL DEFAULT 'ADVANCED GAMING SYSTEM',
  app_version_label VARCHAR(32) NOT NULL DEFAULT 'v1.0.0',
  logo_url TEXT,
  banner_url TEXT,
  background_url TEXT,
  panel_background_url TEXT,
  primary_color VARCHAR(16) NOT NULL DEFAULT '#8B5CF6',
  secondary_color VARCHAR(16) NOT NULL DEFAULT '#3B82F6',
  home_title VARCHAR(160) NOT NULL DEFAULT 'TRUNG TÂM ĐIỀU KHIỂN CAO CẤP',
  home_subtitle TEXT NOT NULL DEFAULT 'Đồng bộ thời gian thực cùng máy chủ HỮU NHÂN PANEL',
  notice_text TEXT NOT NULL DEFAULT 'Chào mừng bạn đến với HỮU NHÂN PANEL v1.0. Hệ thống hoạt động ổn định.',
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  maintenance_message TEXT,
  updated_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. panel_features
CREATE TABLE IF NOT EXISTS panel_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(64) NOT NULL DEFAULT 'UTILITY',
  action_type VARCHAR(64) NOT NULL DEFAULT 'CUSTOM_TOGGLE',
  action_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  icon_url TEXT,
  version_id UUID REFERENCES app_versions(id) ON DELETE SET NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  default_state BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_panel_features_order ON panel_features(sort_order);

-- 8. music_tracks
CREATE TABLE IF NOT EXISTS music_tracks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(160) NOT NULL,
  artist VARCHAR(160) NOT NULL,
  description TEXT,
  audio_url TEXT NOT NULL,
  cover_url TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  mime_type VARCHAR(80) NOT NULL DEFAULT 'audio/mpeg',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  uploaded_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_music_tracks_order ON music_tracks(sort_order);

-- 9. admin_profiles
CREATE TABLE IF NOT EXISTS admin_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_key VARCHAR(64) NOT NULL UNIQUE DEFAULT 'main',
  name VARCHAR(120) NOT NULL DEFAULT 'HỮU NHÂN',
  title VARCHAR(160) NOT NULL DEFAULT 'Founder & Lead Developer',
  bio TEXT NOT NULL DEFAULT 'Chuyên phát triển hệ thống điều khiển và giải pháp công nghệ cao cấp.',
  avatar_url TEXT,
  cover_url TEXT,
  telegram_url TEXT,
  facebook_url TEXT,
  contact_info TEXT,
  custom_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. box_groups
CREATE TABLE IF NOT EXISTS box_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  avatar_url TEXT,
  join_url TEXT NOT NULL,
  version_id UUID REFERENCES app_versions(id) ON DELETE SET NULL,
  member_count_label VARCHAR(64),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_box_groups_order ON box_groups(sort_order);

-- 11. announcements
CREATE TABLE IF NOT EXISTS announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  severity announcement_severity NOT NULL DEFAULT 'INFO',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. uploaded_assets
CREATE TABLE IF NOT EXISTS uploaded_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL UNIQUE,
  mime_type VARCHAR(120) NOT NULL,
  size_bytes INTEGER NOT NULL,
  asset_type asset_type NOT NULL DEFAULT 'IMAGE',
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  uploaded_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. activity_logs
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type actor_type NOT NULL,
  actor_id VARCHAR(128),
  actor_name VARCHAR(160),
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(64),
  entity_id VARCHAR(128),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON activity_logs(action);
