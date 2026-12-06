import React, { useEffect, useState } from 'react';
import { Save, Plus, Trash2, Send, Globe, ExternalLink, UserCircle2 } from 'lucide-react';
import { apiRequest, resolveAssetUrl } from '../lib/api';
import { AdminProfile, CustomLink } from '../types';
import { FileUploadField } from '../components/FileUploadField';
import { useToast } from '../context/ToastContext';

export const ProfilePage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    title: '',
    bio: '',
    avatarUrl: '',
    coverUrl: '',
    telegramUrl: '',
    facebookUrl: '',
    contactInfo: '',
    customLinks: [] as CustomLink[],
  });

  const { notify } = useToast();

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiRequest<{ profile: AdminProfile }>('/api/v1/admin/profile');
        const p = res.profile;
        setForm({
          name: p.name || '',
          title: p.title || '',
          bio: p.bio || '',
          avatarUrl: p.avatarUrl || '',
          coverUrl: p.coverUrl || '',
          telegramUrl: p.telegramUrl || '',
          facebookUrl: p.facebookUrl || '',
          contactInfo: p.contactInfo || '',
          customLinks: Array.isArray(p.customLinks) ? p.customLinks : [],
        });
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Lỗi tải Profile ADMIN.', 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const addLink = () => {
    setForm((f) => ({
      ...f,
      customLinks: [...f.customLinks, { label: '', url: 'https://', icon: 'link' }],
    }));
  };

  const updateLink = (idx: number, field: keyof CustomLink, value: string) => {
    setForm((f) => {
      const next = [...f.customLinks];
      next[idx] = { ...next[idx], [field]: value };
      return { ...f, customLinks: next };
    });
  };

  const removeLink = (idx: number) => {
    setForm((f) => ({ ...f, customLinks: f.customLinks.filter((_, i) => i !== idx) }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/v1/admin/profile', {
        method: 'PUT',
        body: {
          ...form,
          avatarUrl: form.avatarUrl || null,
          coverUrl: form.coverUrl || null,
          telegramUrl: form.telegramUrl || null,
          facebookUrl: form.facebookUrl || null,
          contactInfo: form.contactInfo || null,
          customLinks: form.customLinks.filter((l) => l.label.trim() && l.url.trim()),
        },
      });
      notify('Đã lưu Profile ADMIN & đồng bộ xuống ứng dụng Android!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu thất bại.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="glass-card rounded-2xl h-96 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Quản lý Profile ADMIN</h1>
        <p className="text-sm text-slate-400">
          Hiển thị tại màn hình License Info, TAB 03 Floating Panel và trang Profile trên Android
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Form */}
        <form onSubmit={handleSave} className="xl:col-span-2 glass-card rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-400">Tên ADMIN</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400">Chức danh</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400">Lời giới thiệu</label>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FileUploadField
              label="Ảnh đại diện (Avatar)"
              value={form.avatarUrl}
              onChange={(url) => setForm({ ...form, avatarUrl: url })}
              kind="image"
              assetType="AVATAR"
            />
            <FileUploadField
              label="Ảnh nền (Cover)"
              value={form.coverUrl}
              onChange={(url) => setForm({ ...form, coverUrl: url })}
              kind="image"
              assetType="BACKGROUND"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-400">Link Telegram</label>
              <input
                value={form.telegramUrl}
                onChange={(e) => setForm({ ...form, telegramUrl: e.target.value })}
                placeholder="https://t.me/username"
                className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400">Link Facebook</label>
              <input
                value={form.facebookUrl}
                onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                placeholder="https://facebook.com/username"
                className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400">Thông tin liên hệ bổ sung</label>
            <input
              value={form.contactInfo}
              onChange={(e) => setForm({ ...form, contactInfo: e.target.value })}
              placeholder="Zalo / Hotline / Giờ làm việc..."
              className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
            />
          </div>

          {/* Custom Links */}
          <div className="space-y-3 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Liên kết tùy chỉnh
              </span>
              <button
                type="button"
                onClick={addLink}
                className="px-3 py-1.5 rounded-lg bg-violet-500/20 text-violet-200 text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm link
              </button>
            </div>
            {form.customLinks.map((link, idx) => (
              <div key={idx} className="flex flex-col sm:flex-row gap-2">
                <input
                  value={link.label}
                  onChange={(e) => updateLink(idx, 'label', e.target.value)}
                  placeholder="Tên nút (VD: Website Chính)"
                  className="input-luxury sm:w-44 rounded-xl px-3 py-2 text-xs"
                />
                <input
                  value={link.url}
                  onChange={(e) => updateLink(idx, 'url', e.target.value)}
                  placeholder="https://..."
                  className="input-luxury flex-1 rounded-xl px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => removeLink(idx)}
                  className="p-2 rounded-xl bg-rose-500/15 text-rose-300 self-end sm:self-auto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="neon-gradient-btn px-6 py-3 rounded-xl text-sm font-bold text-white flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Đang lưu...' : 'Lưu Profile ADMIN'}
            </button>
          </div>
        </form>

        {/* Live Mobile Preview */}
        <div className="glass-card rounded-3xl p-5 flex flex-col">
          <div className="text-xs font-bold uppercase tracking-widest text-violet-400 mb-3">
            Xem trước trên App Android
          </div>
          <div className="rounded-3xl overflow-hidden border border-white/10 bg-[#080812] flex-1 flex flex-col">
            <div className="h-32 relative bg-gradient-to-br from-violet-600/40 via-indigo-900/50 to-blue-600/40">
              {form.coverUrl && (
                <img
                  src={resolveAssetUrl(form.coverUrl)}
                  alt="cover"
                  className="w-full h-full object-cover opacity-80"
                />
              )}
              <div className="absolute -bottom-10 left-1/2 -translate-x-1/2">
                <div className="w-20 h-20 rounded-2xl border-2 border-violet-400 overflow-hidden bg-[#121226] flex items-center justify-center shadow-xl shadow-violet-950/60">
                  {form.avatarUrl ? (
                    <img
                      src={resolveAssetUrl(form.avatarUrl)}
                      alt="avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserCircle2 className="w-10 h-10 text-violet-300" />
                  )}
                </div>
              </div>
            </div>

            <div className="pt-12 px-5 pb-6 text-center space-y-3 flex-1">
              <div>
                <div className="text-base font-extrabold text-white">{form.name || 'HỮU NHÂN'}</div>
                <div className="text-xs font-semibold text-violet-300">{form.title || 'Admin'}</div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{form.bio}</p>

              {form.contactInfo && (
                <div className="text-[11px] px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06] text-slate-300">
                  {form.contactInfo}
                </div>
              )}

              <div className="space-y-2 pt-2">
                {form.telegramUrl && (
                  <div className="w-full py-2.5 px-4 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-bold flex items-center justify-center gap-2">
                    <Send className="w-3.5 h-3.5" /> Telegram Chính Chủ
                  </div>
                )}
                {form.facebookUrl && (
                  <div className="w-full py-2.5 px-4 rounded-xl bg-blue-600/15 border border-blue-500/30 text-blue-300 text-xs font-bold flex items-center justify-center gap-2">
                    <Globe className="w-3.5 h-3.5" /> Facebook Admin
                  </div>
                )}
                {form.customLinks.map((l, i) => (
                  <div
                    key={i}
                    className="w-full py-2 px-4 rounded-xl bg-white/[0.05] border border-white/10 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-violet-400" />
                    {l.label || 'Custom Link'}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
