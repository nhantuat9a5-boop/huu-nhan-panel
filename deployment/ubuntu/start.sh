#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
echo "=== KHỞI ĐỘNG HỮU NHÂN PANEL BACKEND (PM2) ==="

cd "$PROJECT_DIR"
pm2 startOrReload "$PROJECT_DIR/deployment/ubuntu/ecosystem.config.cjs" --env production
pm2 save
pm2 startup systemd -u "$(whoami)" --hp "$HOME" >/dev/null 2>&1 || true

sleep 2
echo "Kiểm tra trạng thái API:"
curl -fsS http://127.0.0.1:4000/api/health || echo "[WARN] Backend đang khởi động, kiểm tra logs bằng: pm2 logs huu-nhan-panel-api"
echo ""
