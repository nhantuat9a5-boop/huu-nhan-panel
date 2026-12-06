import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

dotenv.config();
const prisma = new PrismaClient();

async function seed() {
  console.log('[SEED] Initializing HỮU NHÂN PANEL database...');

  // 1. Seed 3 official App Versions (Part 3)
  const versions = [
    {
      code: 'FF_NORMAL',
      name: 'FREE FIRE THƯỜNG',
      packageName: 'com.dts.freefireth',
      description: 'Phiên bản tiêu chuẩn ổn định, tối ưu hiển thị & tiện ích điều khiển nổi mượt mà.',
      accentColor: '#8B5CF6',
      sortOrder: 0,
    },
    {
      code: 'FF_MAX',
      name: 'FREE FIRE MAX',
      packageName: 'com.dts.freefiremax',
      description: 'Phiên bản đồ họa Ultra HD với bảng điều khiển cao cấp và giám sát hiệu năng thời gian thực.',
      accentColor: '#3B82F6',
      sortOrder: 1,
    },
    {
      code: 'FF_VN',
      name: 'FREE FIRE VN',
      packageName: 'com.dts.freefireth',
      description: 'Phiên bản dành riêng cho cộng đồng Việt Nam, đồng bộ BOX và sự kiện trực tiếp từ máy chủ.',
      accentColor: '#A855F7',
      sortOrder: 2,
    },
  ];

  for (const v of versions) {
    await prisma.appVersion.upsert({
      where: { code: v.code },
      update: {
        name: v.name,
        packageName: v.packageName,
        description: v.description,
        accentColor: v.accentColor,
        sortOrder: v.sortOrder,
      },
      create: v,
    });
  }

  // 2. Seed default Panel Config (Part 10.7)
  await prisma.panelConfig.upsert({
    where: { configKey: 'default' },
    update: {},
    create: {
      configKey: 'default',
      appName: 'HỮU NHÂN PANEL',
      subtitle: 'ADVANCED GAMING SYSTEM',
      appVersionLabel: 'v1.0.0',
      primaryColor: '#8B5CF6',
      secondaryColor: '#3B82F6',
      homeTitle: 'TRUNG TÂM ĐIỀU KHIỂN CAO CẤP',
      homeSubtitle: 'Đồng bộ thời gian thực cùng máy chủ HỮU NHÂN PANEL',
      noticeText: 'Chào mừng đến với HỮU NHÂN PANEL v1.0. Mọi cấu hình được cập nhật trực tuyến từ máy chủ.',
    },
  });

  // 3. Seed default Admin Profile (Part 7 & 10.5)
  await prisma.adminProfile.upsert({
    where: { profileKey: 'main' },
    update: {},
    create: {
      profileKey: 'main',
      name: 'HỮU NHÂN',
      title: 'Founder & Lead Developer',
      bio: 'Quản trị viên chính thức của hệ thống HỮU NHÂN PANEL. Liên hệ qua các kênh chính thức bên dưới để được hỗ trợ cấp KEY và giải đáp kỹ thuật.',
      contactInfo: 'Hỗ trợ 24/7 qua Telegram & Facebook chính chủ',
      customLinks: [],
    },
  });

  // 4. Seed starter legitimate Android Utility Panel Features (only if table is empty)
  const existingFeatures = await prisma.panelFeature.count();
  if (existingFeatures === 0) {
    await prisma.panelFeature.createMany({
      data: [
        {
          name: 'HUD Giám sát FPS',
          description: 'Hiển thị tốc độ khung hình (FPS) thực tế của màn hình theo thời gian thực.',
          category: 'HIỆU NĂNG',
          actionType: 'FPS_MONITOR',
          isEnabled: true,
          defaultState: false,
          sortOrder: 0,
        },
        {
          name: 'Tâm Ngắm Hiển Thị (Crosshair)',
          description: 'Hiển thị chấm tâm ngắm trực quan trên lớp phủ Android để căn giữa màn hình.',
          category: 'HIỂN THỊ',
          actionType: 'CROSSHAIR_OVERLAY',
          isEnabled: true,
          defaultState: false,
          sortOrder: 1,
        },
        {
          name: 'Giữ Màn Hình Luôn Sáng',
          description: 'Ngăn màn hình tự động tắt khi đang sử dụng bảng điều khiển nổi.',
          category: 'HIỂN THỊ',
          actionType: 'KEEP_SCREEN_ON',
          isEnabled: true,
          defaultState: true,
          sortOrder: 2,
        },
        {
          name: 'Tăng Độ Sáng Tức Thì',
          description: 'Tối ưu độ sáng hiển thị màn hình rõ nét hơn khi chơi trong môi trường sáng.',
          category: 'HIỂN THỊ',
          actionType: 'BRIGHTNESS_BOOST',
          isEnabled: true,
          defaultState: false,
          sortOrder: 3,
        },
        {
          name: 'Giám Sát Độ Trễ Mạng (Ping)',
          description: 'Đo thời gian phản hồi mạng trực tiếp đến máy chủ HỮU NHÂN PANEL.',
          category: 'MẠNG & HỆ THỐNG',
          actionType: 'NETWORK_PING_HUD',
          isEnabled: true,
          defaultState: false,
          sortOrder: 4,
        },
        {
          name: 'Theo Dõi Nhiệt Độ & RAM',
          description: 'Hiển thị nhiệt độ pin và mức sử dụng RAM thiết bị Android theo thời gian thực.',
          category: 'MẠNG & HỆ THỐNG',
          actionType: 'DEVICE_TEMP_HUD',
          isEnabled: true,
          defaultState: false,
          sortOrder: 5,
        },
        {
          name: 'Khởi Chạy Nhanh Trò Chơi',
          description: 'Mở nhanh ứng dụng phiên bản Free Fire tương ứng đã cài đặt trên máy.',
          category: 'TIỆN ÍCH',
          actionType: 'QUICK_LAUNCH_GAME',
          isEnabled: true,
          defaultState: false,
          sortOrder: 6,
        },
      ],
    });
  }

  // 5. Optional initial admin creation strictly from environment variables (never hardcoded!)
  const adminUsername = process.env.INITIAL_ADMIN_USERNAME?.trim();
  const adminEmail = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD;
  const adminName = process.env.INITIAL_ADMIN_NAME?.trim() || 'Hữu Nhân Admin';

  if (adminUsername && adminEmail && adminPassword && adminPassword.length >= 8) {
    const existingAdmin = await prisma.admin.findFirst({
      where: { OR: [{ username: adminUsername }, { email: adminEmail }] },
    });

    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(adminPassword, 12);
      await prisma.admin.create({
        data: {
          username: adminUsername,
          email: adminEmail,
          passwordHash,
          displayName: adminName,
          role: 'SUPER_ADMIN',
          isActive: true,
        },
      });
      console.log(`[SEED] Created initial SUPER_ADMIN account: ${adminUsername}`);
    } else {
      console.log(`[SEED] Admin "${existingAdmin.username}" already exists — skipped.`);
    }
  } else {
    console.log(
      '[SEED] INITIAL_ADMIN_* env vars not set (or password < 8 chars). Run `pnpm run create-admin` to create your first admin account.'
    );
  }

  console.log('[SEED] Done.');
}

seed()
  .catch((err) => {
    console.error('[SEED ERROR]', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
