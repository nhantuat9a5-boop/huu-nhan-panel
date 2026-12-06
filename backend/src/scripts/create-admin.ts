import dotenv from 'dotenv';
import readline from 'readline';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

dotenv.config();
const prisma = new PrismaClient();

function prompt(rl: readline.Interface, q: string): Promise<string> {
  return new Promise((resolve) => rl.question(q, (ans) => resolve(ans.trim())));
}

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log('\n=== HỮU NHÂN PANEL — TẠO TÀI KHOẢN ADMIN ===\n');

    const username =
      process.argv[2] || (await prompt(rl, 'Tên đăng nhập (username): '));
    const email =
      (process.argv[3] || (await prompt(rl, 'Email quản trị: '))).toLowerCase();
    const displayName =
      process.argv[4] || (await prompt(rl, 'Tên hiển thị (VD: Hữu Nhân Admin): ')) || 'Hữu Nhân Admin';
    const password =
      process.argv[5] || (await prompt(rl, 'Mật khẩu (>= 8 ký tự): '));

    if (!username || username.length < 3) {
      throw new Error('Username phải có ít nhất 3 ký tự.');
    }
    if (!email.includes('@')) {
      throw new Error('Email không hợp lệ.');
    }
    if (!password || password.length < 8) {
      throw new Error('Mật khẩu phải có ít nhất 8 ký tự.');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const admin = await prisma.admin.upsert({
      where: { username },
      update: {
        email,
        displayName,
        passwordHash,
        isActive: true,
        role: 'SUPER_ADMIN',
      },
      create: {
        username,
        email,
        displayName,
        passwordHash,
        role: 'SUPER_ADMIN',
        isActive: true,
      },
    });

    console.log(`\n[OK] Tài khoản SUPER_ADMIN "${admin.username}" (${admin.email}) đã sẵn sàng!\n`);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[ERROR]', err.message || err);
  process.exit(1);
});
