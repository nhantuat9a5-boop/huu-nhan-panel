#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
echo "=== CẬP NHẬT HỮU NHÂN PANEL (UBUNTU VPS) ==="

cd "$PROJECT_DIR"
git pull origin main

echo "[1/3] Cập nhật & Build Backend..."
cd "$PROJECT_DIR/backend"
pnpm install
pnpm prisma:generate
pnpm prisma:push
pnpm build

echo "[2/3] Cập nhật & Build Admin Web..."
cd "$PROJECT_DIR/admin-web"
pnpm install
pnpm build

echo "[3/3] Reload PM2 & Nginx..."
pm2 reload huu-nhan-panel-api --update-env || bash "$PROJECT_DIR/deployment/ubuntu/start.sh"
sudo systemctl reload nginx || true

echo "=== CẬP NHẬT HOÀN TẤT ==="
