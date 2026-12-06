import React, { useEffect, useState } from 'react';
import { Plus, Boxes, ArrowUp, ArrowDown, Pencil, Trash2, ExternalLink, X } from 'lucide-react';
import { apiRequest, resolveAssetUrl } from '../lib/api';
import { AppVersion, BoxGroup } from '../types';
import { FileUploadField } from '../components/FileUploadField';
import { useToast } from '../context/ToastContext';

export const BoxesPage: React.FC = () => {
  const [items, setItems] = useState<BoxGroup[]>([]);
  const [versions, setVersions] = useState<AppVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BoxGroup | null>(null);

  const [form, setForm] = useState({
    name: '',
    description: '',
    avatarUrl: '',
    joinUrl: '',
    versionId: '',
    memberCountLabel: '',
    isActive: true,
  });

  const { notify } = useToast();

  const loadData = async () => {
    setLoading(true);
    try {
      const [bRes, vRes] = await Promise.all([
        apiRequest<{ items: BoxGroup[] }>('/api/v1/admin/boxes'),
        apiRequest<{ items: AppVersion[] }>('/api/v1/admin/versions'),
      ]);
      setItems(bRes.items);
      setVersions(vRes.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải danh sách BOX.', 'error');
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
      avatarUrl: '',
      joinUrl: 'https://t.me/',
      versionId: '',
      memberCountLabel: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (item: BoxGroup) => {
    setEditing(item);
    setForm({
      name: item.name,
      description: item.description,
      avatarUrl: item.avatarUrl || '',
      joinUrl: item.joinUrl,
      versionId: item.versionId || '',
      memberCountLabel: item.memberCountLabel || '',
      isActive: item.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      description: form.description,
      avatarUrl: form.avatarUrl || null,
      joinUrl: form.joinUrl,
      versionId: form.versionId || null,
      memberCountLabel: form.memberCountLabel || null,
      isActive: form.isActive,
    };
    try {
      if (editing) {
        await apiRequest(`/api/v1/admin/boxes/${editing.id}`, { method: 'PATCH', body: payload });
        notify('Đã cập nhật BOX!', 'success');
      } else {
        await apiRequest('/api/v1/admin/boxes', { method: 'POST', body: payload });
        notify('Đã thêm BOX mới!', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu BOX thất bại.', 'error');
    }
  };

  const move = async (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [m] = copy.splice(idx, 1);
    copy.splice(target, 0, m);
    setItems(copy);
    await apiRequest('/api/v1/admin/boxes/reorder', {
      method: 'PATCH',
      body: { orderedIds: copy.map((x) => x.id) },
    });
    notify('Đã lưu thứ tự BOX.', 'info');
  };

  const handleDelete = async (item: BoxGroup) => {
    if (!confirm(`Xóa BOX "${item.name}"?`)) return;
    await apiRequest(`/api/v1/admin/boxes/${item.id}`, { method: 'DELETE' });
    notify('Đã xóa BOX.', 'success');
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Quản lý Hệ thống BOX</h1>
          <p className="text-sm text-slate-400">
            Cộng đồng & nhóm hỗ trợ hiển thị tại tab BOX SYSTEM trên ứng dụng Android
          </p>
        </div>
        <button
          onClick={openCreate}
          className="neon-gradient-btn px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" />
          Thêm BOX mới
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass-card rounded-2xl h-36 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-slate-400">
          Chưa có BOX nào. Nhấn "Thêm BOX mới" để tạo cộng đồng.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {items.map((box, idx) => (
            <div key={box.id} className="glass-card glass-card-hover rounded-2xl p-5 flex gap-4">
              <div className="w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-violet-500/20 to-blue-500/20 border border-white/10 shrink-0 flex items-center justify-center">
                {box.avatarUrl ? (
                  <img src={resolveAssetUrl(box.avatarUrl)} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Boxes className="w-7 h-7 text-violet-300" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-white truncate">{box.name}</h3>
                  <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-300 text-[10px] font-bold shrink-0">
                    {box.version?.name || 'ALL'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 line-clamp-2">{box.description}</p>
                <div className="flex items-center justify-between pt-2">
                  <a
                    href={box.joinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-violet-300 hover:text-violet-200 flex items-center gap-1 truncate max-w-[180px]"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{box.joinUrl}</span>
                  </a>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => move(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg bg-white/5 text-slate-300 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => move(idx, 1)}
                      disabled={idx === items.length - 1}
                      className="p-1.5 rounded-lg bg-white/5 text-slate-300 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => openEdit(box)}
                      className="p-1.5 rounded-lg bg-blue-500/15 text-blue-300"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(box)}
                      className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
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
                {editing ? 'Chỉnh sửa BOX' : 'Thêm BOX mới'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-400">Tên BOX</label>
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
              <div>
                <label className="text-xs font-semibold text-slate-400">Đường dẫn tham gia (URL)</label>
                <input
                  required
                  type="url"
                  value={form.joinUrl}
                  onChange={(e) => setForm({ ...form, joinUrl: e.target.value })}
                  className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-400">Phiên bản</label>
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
                <div>
                  <label className="text-xs font-semibold text-slate-400">Nhãn thành viên</label>
                  <input
                    value={form.memberCountLabel}
                    onChange={(e) => setForm({ ...form, memberCountLabel: e.target.value })}
                    placeholder="VD: 2.5K+ thành viên"
                    className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                  />
                </div>
              </div>
              <FileUploadField
                label="Ảnh đại diện BOX"
                value={form.avatarUrl}
                onChange={(url) => setForm({ ...form, avatarUrl: url })}
                kind="image"
                assetType="AVATAR"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/5 text-slate-300 text-xs font-bold"
                >
                  Hủy
                </button>
                <button type="submit" className="neon-gradient-btn px-5 py-2.5 rounded-xl text-xs font-bold text-white">
                  Lưu BOX
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
