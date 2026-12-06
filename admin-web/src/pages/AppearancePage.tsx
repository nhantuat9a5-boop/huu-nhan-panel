import React, { useEffect, useState } from 'react';
import { Save, Megaphone, Plus, Trash2, Gamepad2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { AnnouncementItem, AppVersion, PanelConfig } from '../types';
import { FileUploadField } from '../components/FileUploadField';
import { useToast } from '../context/ToastContext';

export const AppearancePage: React.FC = () => {
  const [config, setConfig] = useState<PanelConfig | null>(null);
  const [versions, setVersions] = useState<AppVersion[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [saving, setSaving] = useState(false);

  const [newNotice, setNewNotice] = useState({
    title: '',
    content: '',
    severity: 'INFO' as AnnouncementItem['severity'],
    isPinned: false,
  });

  const { notify } = useToast();

  const loadAll = async () => {
    try {
      const [cRes, vRes, aRes] = await Promise.all([
        apiRequest<{ config: PanelConfig }>('/api/v1/admin/config'),
        apiRequest<{ items: AppVersion[] }>('/api/v1/admin/versions'),
        apiRequest<{ items: AnnouncementItem[] }>('/api/v1/admin/announcements'),
      ]);
      setConfig(cRes.config);
      setVersions(vRes.items);
      setAnnouncements(aRes.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải cấu hình giao diện.', 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    try {
      await apiRequest('/api/v1/admin/config', {
        method: 'PUT',
        body: {
          appName: config.appName,
          subtitle: config.subtitle,
          appVersionLabel: config.appVersionLabel,
          logoUrl: config.logoUrl || null,
          bannerUrl: config.bannerUrl || null,
          backgroundUrl: config.backgroundUrl || null,
          panelBackgroundUrl: config.panelBackgroundUrl || null,
          primaryColor: config.primaryColor,
          secondaryColor: config.secondaryColor,
          homeTitle: config.homeTitle,
          homeSubtitle: config.homeSubtitle,
          noticeText: config.noticeText,
          maintenanceMode: config.maintenanceMode,
          maintenanceMessage: config.maintenanceMessage || null,
        },
      });
      notify('Đã lưu giao diện & đẩy cấu hình mới xuống App (không cần build lại APK)!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu cấu hình thất bại.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveVersion = async (v: AppVersion) => {
    try {
      await apiRequest(`/api/v1/admin/versions/${v.id}`, {
        method: 'PATCH',
        body: {
          name: v.name,
          description: v.description,
          coverImageUrl: v.coverImageUrl || null,
          iconUrl: v.iconUrl || null,
          accentColor: v.accentColor,
          isActive: v.isActive,
        },
      });
      notify(`Đã cập nhật phiên bản ${v.name}!`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cập nhật phiên bản thất bại.', 'error');
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/admin/announcements', { method: 'POST', body: newNotice });
      setNewNotice({ title: '', content: '', severity: 'INFO', isPinned: false });
      notify('Đã phát thông báo hệ thống xuống App!', 'success');
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Tạo thông báo thất bại.', 'error');
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    await apiRequest(`/api/v1/admin/announcements/${id}`, { method: 'DELETE' });
    notify('Đã xóa thông báo.', 'success');
    loadAll();
  };

  if (!config) {
    return <div className="glass-card rounded-2xl h-96 animate-pulse" />;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Quản lý Giao diện & Thông báo</h1>
        <p className="text-sm text-slate-400">
          Thay đổi trực tiếp thương hiệu, màu sắc, ảnh nền và nội dung App Android mà không cần build lại APK
        </p>
      </div>

      {/* Main Theme Form */}
      <form onSubmit={handleSaveConfig} className="glass-card rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-400">Tên ứng dụng / Panel</label>
            <input
              required
              value={config.appName}
              onChange={(e) => setConfig({ ...config, appName: e.target.value })}
              className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400">Phụ đề Splash</label>
            <input
              required
              value={config.subtitle}
              onChange={(e) => setConfig({ ...config, subtitle: e.target.value })}
              className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400">Phiên bản hiển thị</label>
            <input
              required
              value={config.appVersionLabel}
              onChange={(e) => setConfig({ ...config, appVersionLabel: e.target.value })}
              className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1 font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FileUploadField
            label="Logo ứng dụng"
            value={config.logoUrl || ''}
            onChange={(url) => setConfig({ ...config, logoUrl: url })}
            kind="image"
            assetType="ICON"
          />
          <FileUploadField
            label="Banner trang chủ"
            value={config.bannerUrl || ''}
            onChange={(url) => setConfig({ ...config, bannerUrl: url })}
            kind="image"
            assetType="BANNER"
          />
          <FileUploadField
            label="Ảnh nền ứng dụng (Background)"
            value={config.backgroundUrl || ''}
            onChange={(url) => setConfig({ ...config, backgroundUrl: url })}
            kind="image"
            assetType="BACKGROUND"
          />
          <FileUploadField
            label="Ảnh nền Floating Panel"
            value={config.panelBackgroundUrl || ''}
            onChange={(url) => setConfig({ ...config, panelBackgroundUrl: url })}
            kind="image"
            assetType="BACKGROUND"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-black/30 border border-white/10">
            <input
              type="color"
              value={config.primaryColor}
              onChange={(e) => setConfig({ ...config, primaryColor: e.target.value })}
              className="w-10 h-10 rounded-lg bg-transparent cursor-pointer"
            />
            <div className="flex-1">
              <div className="text-xs font-bold text-white">Màu chủ đạo (Neon Purple)</div>
              <input
                value={config.primaryColor}
                onChange={(e) => setConfig({ ...config, primaryColor: e.target.value })}
                className="input-luxury rounded-lg px-2.5 py-1 text-xs font-mono mt-1 w-32"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-xl bg-black/30 border border-white/10">
            <input
              type="color"
              value={config.secondaryColor}
              onChange={(e) => setConfig({ ...config, secondaryColor: e.target.value })}
              className="w-10 h-10 rounded-lg bg-transparent cursor-pointer"
            />
            <div className="flex-1">
              <div className="text-xs font-bold text-white">Màu phụ (Electric Blue)</div>
              <input
                value={config.secondaryColor}
                onChange={(e) => setConfig({ ...config, secondaryColor: e.target.value })}
                className="input-luxury rounded-lg px-2.5 py-1 text-xs font-mono mt-1 w-32"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-400">Tiêu đề Trang chủ</label>
            <input
              value={config.homeTitle}
              onChange={(e) => setConfig({ ...config, homeTitle: e.target.value })}
              className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400">Mô tả Trang chủ</label>
            <input
              value={config.homeSubtitle}
              onChange={(e) => setConfig({ ...config, homeSubtitle: e.target.value })}
              className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-400">Nội dung thông báo nhanh</label>
          <textarea
            rows={2}
            value={config.noticeText}
            onChange={(e) => setConfig({ ...config, noticeText: e.target.value })}
            className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
          />
        </div>

        <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 space-y-3">
          <label className="flex items-center gap-2.5 text-sm font-bold text-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={config.maintenanceMode}
              onChange={(e) => setConfig({ ...config, maintenanceMode: e.target.checked })}
              className="accent-amber-500"
            />
            Bật chế độ bảo trì hệ thống
          </label>
          {config.maintenanceMode && (
            <input
              value={config.maintenanceMessage || ''}
              onChange={(e) => setConfig({ ...config, maintenanceMessage: e.target.value })}
              placeholder="Thông báo bảo trì hiển thị trên App..."
              className="input-luxury w-full rounded-xl px-3.5 py-2 text-sm"
            />
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="neon-gradient-btn px-6 py-3 rounded-xl text-sm font-bold text-white flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Đang lưu...' : 'Lưu & Đồng bộ Giao diện'}
          </button>
        </div>
      </form>

      {/* Version Cards Customization */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Gamepad2 className="w-5 h-5 text-violet-400" />
          <h2 className="text-lg font-bold text-white">Tùy chỉnh 3 Card Phiên bản Free Fire</h2>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {versions.map((v, idx) => (
            <div key={v.id} className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-3">
              <div className="text-xs font-mono text-violet-300 font-bold">{v.code}</div>
              <input
                value={v.name}
                onChange={(e) => {
                  const next = [...versions];
                  next[idx] = { ...v, name: e.target.value };
                  setVersions(next);
                }}
                className="input-luxury w-full rounded-xl px-3 py-2 text-sm font-bold"
              />
              <textarea
                rows={2}
                value={v.description}
                onChange={(e) => {
                  const next = [...versions];
                  next[idx] = { ...v, description: e.target.value };
                  setVersions(next);
                }}
                className="input-luxury w-full rounded-xl px-3 py-2 text-xs"
              />
              <FileUploadField
                label="Ảnh bìa Card"
                value={v.coverImageUrl || ''}
                onChange={(url) => {
                  const next = [...versions];
                  next[idx] = { ...v, coverImageUrl: url };
                  setVersions(next);
                }}
                kind="image"
                assetType="BANNER"
              />
              <button
                type="button"
                onClick={() => handleSaveVersion(v)}
                className="w-full py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/35 text-violet-200 text-xs font-bold"
              >
                Lưu phiên bản
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Announcements */}
      <div className="glass-card rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-blue-400" />
          <h2 className="text-lg font-bold text-white">Gửi Thông báo Hệ thống</h2>
        </div>

        <form onSubmit={handleCreateAnnouncement} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            required
            value={newNotice.title}
            onChange={(e) => setNewNotice({ ...newNotice, title: e.target.value })}
            placeholder="Tiêu đề thông báo..."
            className="input-luxury rounded-xl px-3.5 py-2.5 text-sm"
          />
          <input
            required
            value={newNotice.content}
            onChange={(e) => setNewNotice({ ...newNotice, content: e.target.value })}
            placeholder="Nội dung chi tiết..."
            className="input-luxury md:col-span-2 rounded-xl px-3.5 py-2.5 text-sm"
          />
          <div className="flex gap-2">
            <select
              value={newNotice.severity}
              onChange={(e) =>
                setNewNotice({ ...newNotice, severity: e.target.value as AnnouncementItem['severity'] })
              }
              className="input-luxury flex-1 rounded-xl px-3 py-2.5 text-xs"
            >
              <option value="INFO">INFO</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="WARNING">WARNING</option>
              <option value="URGENT">URGENT</option>
            </select>
            <button
              type="submit"
              className="neon-gradient-btn px-4 rounded-xl text-xs font-bold text-white flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> Gửi
            </button>
          </div>
        </form>

        <div className="space-y-2.5">
          {announcements.map((a) => (
            <div
              key={a.id}
              className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 text-[10px] font-bold">
                    {a.severity}
                  </span>
                  <span className="font-bold text-white text-sm truncate">{a.title}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{a.content}</p>
              </div>
              <button
                onClick={() => handleDeleteAnnouncement(a.id)}
                className="p-2 rounded-lg bg-rose-500/15 text-rose-300 shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
