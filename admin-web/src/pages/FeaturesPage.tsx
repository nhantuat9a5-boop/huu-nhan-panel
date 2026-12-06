import React, { useEffect, useState } from 'react';
import { Plus, ArrowUp, ArrowDown, Pencil, Trash2, X, Sliders } from 'lucide-react';
import { apiRequest, resolveAssetUrl } from '../lib/api';
import { AppVersion, PanelFeature } from '../types';
import { FileUploadField } from '../components/FileUploadField';
import { useToast } from '../context/ToastContext';

const ACTION_TYPES = [
  { value: 'FPS_MONITOR', label: 'HUD Giám sát FPS (Realtime)' },
  { value: 'CROSSHAIR_OVERLAY', label: 'Tâm ngắm hiển thị (Crosshair Overlay)' },
  { value: 'KEEP_SCREEN_ON', label: 'Giữ màn hình luôn sáng' },
  { value: 'BRIGHTNESS_BOOST', label: 'Tăng độ sáng hiển thị' },
  { value: 'DND_GAMING_MODE', label: 'Chế độ tập trung chơi game' },
  { value: 'NETWORK_PING_HUD', label: 'Giám sát Ping mạng đến Server' },
  { value: 'DEVICE_TEMP_HUD', label: 'Hiển thị Nhiệt độ Pin & RAM' },
  { value: 'QUICK_LAUNCH_GAME', label: 'Khởi chạy nhanh Game Free Fire' },
  { value: 'CUSTOM_TOGGLE', label: 'Công tắc tiện ích tùy chỉnh' },
];

export const FeaturesPage: React.FC = () => {
  const [items, setItems] = useState<PanelFeature[]>([]);
  const [versions, setVersions] = useState<AppVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PanelFeature | null>(null);

  const [form, setForm] = useState({
    name: '',
    description: '',
    category: 'HIỆU NĂNG',
    actionType: 'CUSTOM_TOGGLE',
    iconUrl: '',
    versionId: '',
    isEnabled: true,
    defaultState: false,
  });

  const { notify } = useToast();

  const loadData = async () => {
    setLoading(true);
    try {
      const [fRes, vRes] = await Promise.all([
        apiRequest<{ items: PanelFeature[] }>('/api/v1/admin/features'),
        apiRequest<{ items: AppVersion[] }>('/api/v1/admin/versions'),
      ]);
      setItems(fRes.items);
      setVersions(vRes.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải danh sách chức năng.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      description: '',
      category: 'HIỆU NĂNG',
      actionType: 'FPS_MONITOR',
      iconUrl: '',
      versionId: '',
      isEnabled: true,
      defaultState: false,
    });
    setModalOpen(true);
  };

  const openEdit = (item: PanelFeature) => {
    setEditing(item);
    setForm({
      name: item.name,
      description: item.description,
      category: item.category,
      actionType: item.actionType,
      iconUrl: item.iconUrl || '',
      versionId: item.versionId || '',
      isEnabled: item.isEnabled,
      defaultState: item.defaultState,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      description: form.description,
      category: form.category,
      actionType: form.actionType,
      iconUrl: form.iconUrl || null,
      versionId: form.versionId || null,
      isEnabled: form.isEnabled,
      defaultState: form.defaultState,
    };

    try {
      if (editing) {
        await apiRequest(`/api/v1/admin/features/${editing.id}`, { method: 'PATCH', body: payload });
        notify('Đã cập nhật chức năng và đồng bộ xuống App!', 'success');
      } else {
        await apiRequest('/api/v1/admin/features', { method: 'POST', body: payload });
        notify('Đã thêm chức năng mới và đồng bộ xuống App!', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu chức năng thất bại.', 'error');
    }
  };

  const toggleEnabled = async (item: PanelFeature) => {
    try {
      await apiRequest(`/api/v1/admin/features/${item.id}`, {
        method: 'PATCH',
        body: { isEnabled: !item.isEnabled },
      });
      notify('Đã cập nhật trạng thái hiển thị xuống App.', 'success');
      loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi cập nhật.', 'error');
    }
  };

  const move = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setItems(copy);
    try {
      await apiRequest('/api/v1/admin/features/reorder', {
        method: 'PATCH',
        body: { orderedIds: copy.map((x) => x.id) },
      });
      notify('Đã lưu thứ tự chức năng.', 'info');
    } catch {
      loadData();
    }
  };

  const handleDelete = async (item: PanelFeature) => {
    if (!confirm(`Xóa chức năng "${item.name}"?`)) return;
    try {
      await apiRequest(`/api/v1/admin/features/${item.id}`, { method: 'DELETE' });
      notify('Đã xóa chức năng.', 'success');
      loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xóa thất bại.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Quản lý Chức năng Panel</h1>
          <p className="text-sm text-slate-400">
            Cấu hình danh sách tiện ích hợp lệ trong TAB 01 — FUNCTIONS và đồng bộ realtime xuống Android
          </p>
        </div>
        <button
          onClick={openCreate}
          className="neon-gradient-btn px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" />
          Thêm chức năng
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass-card rounded-2xl h-32 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-slate-400">
          Chưa có chức năng nào. Nhấn "Thêm chức năng" để tạo mới.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="glass-card glass-card-hover rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <div className="flex items-center gap-3.5 flex-1 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500/20 to-blue-500/20 border border-white/10 flex items-center justify-center shrink-0 overflow-hidden">
                  {item.iconUrl ? (
                    <img src={resolveAssetUrl(item.iconUrl)} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Sliders className="w-5 h-5 text-violet-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-white text-sm">{item.name}</h3>
                    <span className="px-2 py-0.5 rounded-md bg-violet-500/15 text-violet-300 text-[10px] font-bold">
                      {item.category}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-300 text-[10px] font-mono">
                      {item.actionType}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white/5 text-slate-300 text-[10px]">
                      {item.version?.name || 'Tất cả phiên bản'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  onClick={() => toggleEnabled(item)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    item.isEnabled
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-slate-800 border-white/10 text-slate-400'
                  }`}
                >
                  {item.isEnabled ? 'Đang bật' : 'Đang ẩn'}
                </button>
                <button
                  onClick={() => move(idx, -1)}
                  disabled={idx === 0}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 disabled:opacity-30"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  onClick={() => move(idx, 1)}
                  disabled={idx === items.length - 1}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 disabled:opacity-30"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  onClick={() => openEdit(item)}
                  className="p-2 rounded-lg bg-blue-500/15 hover:bg-blue-500/30 text-blue-300"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(item)}
                  className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="glass-card rounded-3xl max-w-lg w-full p-6 space-y-4 border border-violet-500/30 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {editing ? 'Chỉnh sửa chức năng' : 'Thêm chức năng mới'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-400">Tên chức năng</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400">Mô tả</label>
                <textarea
                  required
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-400">Nhóm chức năng</label>
                  <input
                    required
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="HIỆU NĂNG / HIỂN THỊ"
                    className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400">Phiên bản hiển thị</label>
                  <select
                    value={form.versionId}
                    onChange={(e) => setForm({ ...form, versionId: e.target.value })}
                    className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                  >
                    <option value="">Tất cả phiên bản</option>
                    {versions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400">Tác vụ Android hợp lệ</label>
                <select
                  value={form.actionType}
                  onChange={(e) => setForm({ ...form, actionType: e.target.value })}
                  className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                >
                  {ACTION_TYPES.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>

              <FileUploadField
                label="Icon chức năng"
                value={form.iconUrl}
                onChange={(url) => setForm({ ...form, iconUrl: url })}
                kind="image"
                assetType="ICON"
              />

              <div className="flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isEnabled}
                    onChange={(e) => setForm({ ...form, isEnabled: e.target.checked })}
                    className="accent-violet-500"
                  />
                  Hiển thị trên App
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.defaultState}
                    onChange={(e) => setForm({ ...form, defaultState: e.target.checked })}
                    className="accent-violet-500"
                  />
                  Mặc định bật sẵn
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/5 text-slate-300 text-xs font-bold"
                >
                  Hủy
                </button>
                <button type="submit" className="neon-gradient-btn px-5 py-2.5 rounded-xl text-xs font-bold text-white">
                  Lưu & Đồng bộ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
