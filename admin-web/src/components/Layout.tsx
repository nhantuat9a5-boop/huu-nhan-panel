import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  KeyRound,
  Sliders,
  Music,
  UserCircle2,
  Boxes,
  Palette,
  ShieldAlert,
  LogOut,
  Menu,
  X,
  Radio,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/', label: 'Tổng quan', icon: LayoutDashboard },
  { to: '/licenses', label: 'Quản lý KEY', icon: KeyRound },
  { to: '/features', label: 'Chức năng Panel', icon: Sliders },
  { to: '/music', label: 'Kho Nhạc', icon: Music },
  { to: '/profile', label: 'Profile Admin', icon: UserCircle2 },
  { to: '/boxes', label: 'Hệ thống BOX', icon: Boxes },
  { to: '/appearance', label: 'Giao diện & TB', icon: Palette },
  { to: '/users-logs', label: 'Thiết bị & Logs', icon: ShieldAlert },
];

export const Layout: React.FC = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { admin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-6 flex items-center gap-3 border-b border-white/[0.06]">
        <div className="relative">
          <div className="absolute inset-0 bg-violet-500/40 blur-lg rounded-full" />
          <BrandLogo size={42} className="relative" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-extrabold tracking-wider bg-gradient-to-r from-violet-300 via-white to-blue-300 bg-clip-text text-transparent truncate">
            HỮU NHÂN PANEL
          </div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-400/90">
            ADMIN CONTROL
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => setDrawerOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-violet-600/30 to-blue-600/20 text-white border border-violet-500/40 shadow-lg shadow-violet-950/40'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-white/[0.06] space-y-3">
        <div className="px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
          <div className="text-xs font-bold text-white truncate">{admin?.displayName}</div>
          <div className="text-[11px] text-slate-400 truncate">@{admin?.username} · {admin?.role}</div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-bold transition"
        >
          <LogOut className="w-4 h-4" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 glass-card border-r border-white/[0.07] sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-[#0b0b16] border-r border-white/10 h-full z-10">
            <button
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between border-b border-white/[0.06] bg-[#06060d]/80 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/5 border border-white/10 text-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>HỮU NHÂN PANEL REALTIME ENGINE</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>Server Online</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
