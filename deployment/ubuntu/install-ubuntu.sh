#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# HỮU NHÂN PANEL — Ubuntu 22.04 / 24.04 VPS Automated Installer
# ==============================================================================

if [ "$EUID" -ne 0 ]; then
  echo "[ERROR] Vui lòng chạy script với quyền root: sudo bash install-ubuntu.sh"
  exit 1
fi

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
echo "=== HỮU NHÂN PANEL — CÀI ĐẶT UBUNTU VPS ==="
echo "Project directory: $PROJECT_DIR"

read -rp "Nhập domain API (VD: api.domain.com): " API_DOMAIN
read -rp "Nhập domain Admin Web (VD: admin.domain.com): " ADMIN_DOMAIN
read -rp "Nhập email nhận chứng chỉ SSL Let's Encrypt: " SSL_EMAIL
read -rp "Nhập tên database PostgreSQL [huu_nhan_panel]: " DB_NAME
DB_NAME="${DB_NAME:-huu_nhan_panel}"
read -rp "Nhập user PostgreSQL [huunhan_user]: " DB_USER
DB_USER="${DB_USER:-huunhan_user}"
read -rsp "Nhập mật khẩu PostgreSQL cho $DB_USER: " DB_PASS
echo ""

if [ -z "$API_DOMAIN" ] || [ -z "$ADMIN_DOMAIN" ] || [ -z "$DB_PASS" ]; then
  echo "[ERROR] Thiếu thông tin domain hoặc mật khẩu database."
  exit 1
fi

echo "[1/7] Cập nhật hệ thống & cài đặt công cụ cần thiết..."
apt-get update -y
apt-get install -y curl git build-essential nginx postgresql postgresql-contrib certbot python3-certbot-nginx ufw

echo "[2/7] Cài đặt Node.js 20 LTS, pnpm và PM2..."
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
npm install -g pnpm pm2

echo "[3/7] Cấu hình PostgreSQL Database..."
systemctl enable postgresql
systemctl start postgresql
sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'" | grep -q 1 || \
  sudo -u postgres psql -c "CREATE USER ${DB_USER} WITH PASSWORD '${DB_PASS}';"
sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1 || \
  sudo -u postgres psql -c "CREATE DATABASE ${DB_NAME} OWNER ${DB_USER};"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE ${DB_NAME} TO ${DB_USER};"

echo "[4/7] Tạo file cấu hình .env với secret ngẫu nhiên..."
JWT_ADMIN_SECRET="$(openssl rand -hex 48)"
JWT_CLIENT_SECRET="$(openssl rand -hex 48)"

cat > "$PROJECT_DIR/backend/.env" <<EOF
NODE_ENV=production
PORT=4000
HOST=127.0.0.1
PUBLIC_API_URL=https://${API_DOMAIN}
ADMIN_WEB_URL=https://${ADMIN_DOMAIN}
CORS_ORIGINS=https://${ADMIN_DOMAIN}
DATABASE_URL=postgresql://${DB_USER}:${DB_PASS}@127.0.0.1:5432/${DB_NAME}?schema=public
JWT_ADMIN_SECRET=${JWT_ADMIN_SECRET}
JWT_CLIENT_SECRET=${JWT_CLIENT_SECRET}
JWT_ADMIN_EXPIRES_IN=12h
JWT_CLIENT_EXPIRES_IN=30d
UPLOAD_DIR=./uploads
MAX_IMAGE_SIZE_MB=10
MAX_AUDIO_SIZE_MB=30
EOF

cat > "$PROJECT_DIR/admin-web/.env" <<EOF
VITE_API_BASE_URL=https://${API_DOMAIN}
VITE_WS_URL=wss://${API_DOMAIN}/ws
EOF

echo "[5/7] Build Backend & chạy Database Migrations + Seed..."
cd "$PROJECT_DIR/backend"
pnpm install
pnpm prisma:generate
pnpm prisma:push
pnpm db:seed
pnpm build

echo "[6/7] Build Admin Website..."
cd "$PROJECT_DIR/admin-web"
pnpm install
pnpm build

echo "[7/7] Cấu hình Nginx Reverse Proxy, Firewall & PM2..."
sed \
  -e "s|__API_DOMAIN__|${API_DOMAIN}|g" \
  -e "s|__ADMIN_DOMAIN__|${ADMIN_DOMAIN}|g" \
  -e "s|__PROJECT_DIR__|${PROJECT_DIR}|g" \
  "$PROJECT_DIR/deployment/ubuntu/nginx.conf.template" > /etc/nginx/sites-available/huu-nhan-panel

ln -sf /etc/nginx/sites-available/huu-nhan-panel /etc/nginx/sites-enabled/huu-nhan-panel
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

ufw allow OpenSSH || true
ufw allow 'Nginx Full' || true

bash "$PROJECT_DIR/deployment/ubuntu/start.sh"

if [ -n "$SSL_EMAIL" ]; then
  echo "Đang cấp chứng chỉ SSL HTTPS qua Certbot..."
  certbot --nginx -d "$API_DOMAIN" -d "$ADMIN_DOMAIN" --non-interactive --agree-tos -m "$SSL_EMAIL" --redirect || \
    echo "[WARN] Certbot chưa chạy được (hãy trỏ DNS domain về IP VPS rồi chạy: certbot --nginx -d $API_DOMAIN -d $ADMIN_DOMAIN)"
fi

echo ""
echo "======================================================================"
echo "CÀI ĐẶT HOÀN TẤT!"
echo "Admin Website: https://${ADMIN_DOMAIN}"
echo "Backend API:   https://${API_DOMAIN}/api/health"
echo ""
echo "Bước tiếp theo — Tạo tài khoản SUPER_ADMIN đầu tiên:"
echo "  cd $PROJECT_DIR/backend && pnpm run create-admin"
echo "======================================================================"
