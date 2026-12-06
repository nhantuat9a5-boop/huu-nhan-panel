# HỮU NHÂN PANEL v1.0 — Premium Gaming Control Center

Hệ thống sản phẩm hoàn chỉnh gồm:
- **Android Native App (`android-app/`)**: Kotlin + Jetpack Compose + Material 3 + Android Native Foreground Overlay Service (`WindowManager`) + Media3 ExoPlayer + EncryptedSharedPreferences + WebSocket đồng bộ thời gian thực.
- **Website Admin Dashboard (`admin-web/`)**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Recharts — phong cách Black Luxury Dark Glassmorphism (Neon Purple & Electric Blue).
- **Backend API & Realtime Server (`backend/`)**: Node.js + Express + TypeScript + Prisma ORM + PostgreSQL (13 bảng chuẩn hóa) + WebSocket (`ws`) + JWT + Bcrypt + Multer Uploads.
- **CI/CD & VPS Deployment (`deployment/`, `.github/workflows/`)**: GitHub Actions tự động build `HuuNhanPanel.apk`, hỗ trợ triển khai độc lập trên **Ubuntu VPS (22.04/24.04)**, **Windows Server VPS (2019/2022)** hoặc **Docker Compose**.

---

## Cấu trúc dự án

```text
huu-nhan-panel/
├── android-app/                 # Ứng dụng Android (Kotlin + Jetpack Compose + Native Overlay + Media3)
│   ├── app/
│   ├── gradle/
│   └── build.gradle.kts
├── admin-web/                   # Website quản trị HỮU NHÂN PANEL ADMIN
│   ├── src/
│   └── package.json
├── backend/                     # Backend REST API + WebSocket + Prisma
│   ├── src/
│   ├── prisma/
│   └── package.json
├── database/
│   └── migrations/
│       └── 001_initial_schema.sql  # SQL PostgreSQL đầy đủ 13 bảng
├── deployment/
│   ├── ubuntu/                  # install-ubuntu.sh, start.sh, update.sh, nginx, PM2
│   ├── windows/                 # install-windows.ps1, start-windows.ps1, update-windows.ps1, Caddy/IIS
│   └── docker-compose.yml       # Triển khai container Docker
├── .github/
│   └── workflows/
│       └── build-apk.yml        # GitHub Actions build HuuNhanPanel.apk + kiểm thử CI
├── .env.example
├── .gitignore
└── README.md
```

---

## 1. Cấu trúc Cơ sở dữ liệu (13 bảng PostgreSQL)

Migration SQL nằm tại `database/migrations/001_initial_schema.sql` và Prisma Schema tại `backend/prisma/schema.prisma`:

1. `admins` — Tài khoản quản trị (mã hóa bcrypt, phân quyền `SUPER_ADMIN` / `ADMIN`).
2. `users` — Thiết bị Android đã kích hoạt, trạng thái ban.
3. `app_versions` — 3 phiên bản mặc định: `FREE FIRE THƯỜNG`, `FREE FIRE MAX`, `FREE FIRE VN`.
4. `licenses` — KEY bản quyền (1 ngày, 7 ngày, 30 ngày, 90 ngày, vĩnh viễn `PERMANENT`, tùy chỉnh theo giờ).
5. `license_activations` — Theo dõi kích hoạt theo thiết bị & giới hạn thiết bị.
6. `panel_configs` — Cấu hình thương hiệu, logo, banner, ảnh nền, màu sắc, thông báo (đồng bộ động không cần build lại APK).
7. `panel_features` — Danh sách chức năng tiện ích hợp lệ trong TAB 01 Floating Panel.
8. `music_tracks` — Kho nhạc & ảnh bìa cho TAB 02 Media3 ExoPlayer.
9. `admin_profiles` — Hồ sơ ADMIN, Telegram, Facebook, liên kết tùy chỉnh.
10. `box_groups` — Danh sách BOX cộng đồng theo phiên bản.
11. `announcements` — Thông báo hệ thống hiển thị trên App.
12. `uploaded_assets` — Nhật ký tệp ảnh/nhạc đã tải lên máy chủ.
13. `activity_logs` — Nhật ký kiểm toán mọi thao tác ADMIN & USER.

---

## 2. Triển khai trên Ubuntu VPS (22.04 / 24.04)

1. Trỏ DNS tên miền về IP VPS:
   - `A` record: `api.domain.com` -> IP VPS
   - `A` record: `admin.domain.com` -> IP VPS
2. Clone repository lên VPS và chạy trình cài đặt tự động:

```bash
git clone https://github.com/<USERNAME>/huu-nhan-panel.git /opt/huu-nhan-panel
cd /opt/huu-nhan-panel
sudo bash deployment/ubuntu/install-ubuntu.sh
```

Script sẽ tự động cài: Node.js 20 LTS, `pnpm`, PM2, PostgreSQL + database/user, sinh JWT secrets ngẫu nhiên, chạy Prisma schema + seed, build Backend & Admin Web, cấu hình Nginx Reverse Proxy (hỗ trợ `/ws` WebSocket & upload 50MB), mở Firewall UFW và cấp chứng chỉ **SSL HTTPS (Certbot)**.

### Tạo tài khoản ADMIN đầu tiên

```bash
cd /opt/huu-nhan-panel/backend
pnpm run create-admin
```

### Khởi động & Cập nhật trên Ubuntu VPS

```bash
# Khởi động / kiểm tra health
bash /opt/huu-nhan-panel/deployment/ubuntu/start.sh

# Cập nhật phiên bản mới từ GitHub
bash /opt/huu-nhan-panel/deployment/ubuntu/update.sh
```

---

## 3. Triển khai trên Windows Server VPS (2019 / 2022)

1. Cài sẵn **Node.js 20 LTS**, **Git** và **PostgreSQL 15/16** trên Windows Server.
2. Tạo database `huu_nhan_panel` trong PostgreSQL.
3. Mở **PowerShell (Run as Administrator)** và chạy:

```powershell
git clone https://github.com/<USERNAME>/huu-nhan-panel.git C:\huu-nhan-panel
cd C:\huu-nhan-panel
powershell -ExecutionPolicy Bypass -File .\deployment\windows\install-windows.ps1
```

4. Tạo tài khoản ADMIN đầu tiên:

```powershell
cd C:\huu-nhan-panel\backend
pnpm run create-admin
```

5. Khởi chạy hệ thống + HTTPS Reverse Proxy (Caddy tự động cấp SSL Let's Encrypt, hoặc dùng IIS với `deployment/windows/iis-web.config.template`):

```powershell
powershell -ExecutionPolicy Bypass -File C:\huu-nhan-panel\deployment\windows\start-windows.ps1
```

6. Cập nhật khi có bản mới:

```powershell
powershell -ExecutionPolicy Bypass -File C:\huu-nhan-panel\deployment\windows\update-windows.ps1
```

---

## 4. Triển khai nhanh bằng Docker Compose (Tùy chọn)

```bash
cp .env.example deployment/.env
# Chỉnh sửa mật khẩu DB, JWT secrets và domain trong deployment/.env
cd deployment
docker compose up -d --build
docker compose exec backend pnpm run db:seed
docker compose exec backend pnpm run create-admin
```

---

## 5. Build APK tự động trên GitHub Actions (`HuuNhanPanel.apk`)

Workflow `.github/workflows/build-apk.yml` sẽ tự động chạy mỗi khi push lên nhánh `main` (hoặc chạy thủ công qua tab **Actions → Run workflow**).

### Cấu hình GitHub Secrets (Repository Settings → Secrets and variables → Actions)

| Secret | Bắt buộc | Mô tả |
|---|---|---|
| `API_BASE_URL_PROD` | Khuyến nghị | Địa chỉ HTTPS Backend VPS của bạn, VD: `https://api.domain.com` |
| `ANDROID_KEYSTORE_BASE64` | Tùy chọn | Nội dung file `.jks` đã mã hóa base64 (`base64 -w0 release.jks`) |
| `ANDROID_KEYSTORE_PASSWORD` | Tùy chọn | Mật khẩu Keystore |
| `ANDROID_KEY_ALIAS` | Tùy chọn | Alias khóa ký |
| `ANDROID_KEY_PASSWORD` | Tùy chọn | Mật khẩu khóa ký |

> Nếu chưa cấu hình Keystore Secrets, workflow vẫn build thành công file `HuuNhanPanel.apk` cài đặt được ngay. Khi thêm Secrets, APK sẽ tự động được ký bằng Release Keystore bảo mật.

### Tải file APK sau khi build

Vào tab **Actions** trên GitHub → chọn lần chạy mới nhất → mục **Artifacts** → tải **`HuuNhanPanel-APK`** (chứa `HuuNhanPanel.apk`).

---

## 6. Đồng bộ thời gian thực & Không cần build lại APK

Khi ADMIN cập nhật trên Website (`https://admin.domain.com`):
- Tên app, Logo, Banner, Ảnh nền app/panel, Màu chủ đạo/phụ, Thông báo
- Danh sách chức năng Floating Panel (TAB 01)
- Kho nhạc & ảnh bìa (TAB 02)
- Profile ADMIN & liên kết liên hệ (TAB 03)
- Danh sách BOX cộng đồng
- Khóa/xóa KEY bản quyền

Backend phát sự kiện WebSocket (`/ws`) ngay lập tức để toàn bộ ứng dụng Android đang mở đồng bộ dữ liệu mới nhất hoặc thu hồi phiên ngay khi KEY bị khóa.

---

## 7. Bảo mật & Lưu ý chất lượng

- Không lưu mật khẩu ADMIN, JWT secret hay thông tin kết nối DB trong mã nguồn APK.
- Mọi kiểm tra KEY & bộ đếm thời gian đều xác thực phía server kết hợp `ServerClock` chống chỉnh giờ máy.
- Toàn bộ chức năng trong TAB 01 — FUNCTIONS chỉ thực thi tiện ích Android hợp lệ (FPS/Ping/Nhiệt độ HUD, Tâm ngắm hiển thị, Giữ sáng màn hình, Độ sáng, Khởi chạy nhanh game) — tuyệt đối không can thiệp trái phép bộ nhớ hoặc cơ chế bảo vệ trò chơi.
