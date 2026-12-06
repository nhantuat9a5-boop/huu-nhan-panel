import React, { useEffect, useState } from 'react';
import {
  Plus,
  Layers,
  Search,
  Copy,
  Lock,
  Unlock,
  Trash2,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { AppVersion, LicenseDurationType, LicenseItem } from '../types';
import { useToast } from '../context/ToastContext';

const DURATION_OPTIONS: Array<{ value: LicenseDurationType; label: string }> = [
  { value: 'ONE_DAY', label: '1 Ngày' },
  { value: 'SEVEN_DAYS', label: '7 Ngày' },
  { value: 'THIRTY_DAYS', label: '30 Ngày' },
  { value: 'NINETY_DAYS', label: '90 Ngày' },
  { value: 'PERMANENT', label: 'Vĩnh viễn (PERMANENT)' },
  { value: 'CUSTOM', label: 'Tùy chỉnh (giờ)' },
];

const STATUS_BADGE: Record<string, string> = {
  UNUSED: 'bg-slate-500/20 text-slate-200 border-slate-400/30',
  ACTIVE: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
  EXPIRED: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
  LOCKED: 'bg-rose-500/20 text-rose-300 border-rose-500/35',
};

export const LicensesPage: React.FC = () => {
  const [items, setItems] = useState<LicenseItem[]>([]);
  const [versions, setVersions] = useState<AppVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [versionFilter, setVersionFilter] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [bulkResult, setBulkResult] = useState<string[]>([]);
  const [lockTarget, setLockTarget] = useState<LicenseItem | null>(null);
  const [lockReason, setLockReason] = useState('');

  const [form, setForm] = useState({
    keyCode: '',
    prefix: 'HNP',
    label: '',
    versionId: 'ALL',
    durationType: 'THIRTY_DAYS' as LicenseDurationType,
    durationHours: 24,
    maxDevices: 1,
    notes: '',
    bulkCount: 10,
  });

  const { notify } = useToast();

  const fetchVersions = async () => {
    try {
      const res = await apiRequest<{ items: AppVersion[] }>('/api/v1/admin/versions');
      setVersions(res.items);
    } catch {
      // handled elsewhere
    }
  };

  const fetchLicenses = async (targetPage = page) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        limit: '15',
      });
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      if (versionFilter) qs.set('versionId', versionFilter);

      const res = await apiRequest<{
        items: LicenseItem[];
        pagination: { page: number; totalPages: number; total: number };
      }>(`/api/v1/admin/licenses?${qs.toString()}`);

      setItems(res.items);
      setPage(res.pagination.page);
      setTotalPages(res.pagination.totalPages);
      setTotal(res.pagination.total);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải danh sách KEY.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVersions();
  }, []);

  useEffect(() => {
    fetchLicenses(1);
  }, [statusFilter, versionFilter]);

  const copyText = async (text: string) => {
    await navigator.clipboard.writeText(text);
    notify('Đã sao chép KEY vào khay nhớ tạm!', 'success');
  };

  const handleCreateSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const allVersions = form.versionId === 'ALL';
      const res = await apiRequest<{ license: LicenseItem }>('/api/v1/admin/licenses', {
        method: 'POST',
        body: {
          keyCode: form.keyCode.trim() || undefined,
          prefix: form.prefix.trim() || 'HNP',
          label: form.label.trim() || undefined,
          allVersions,
          versionId: allVersions ? null : form.versionId,
          durationType: form.durationType,
          durationHours: form.durationType === 'CUSTOM' ? Number(form.durationHours) : undefined,
          maxDevices: Number(form.maxDevices) || 1,
          notes: form.notes.trim() || undefined,
        },
      });
      notify(`Đã tạo KEY: ${res.license.keyCode}`, 'success');
      setShowCreate(false);
      setForm((f) => ({ ...f, keyCode: '', label: '', notes: '' }));
      fetchLicenses(1);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Tạo KEY thất bại.', 'error');
    }
  };

  const handleCreateBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const allVersions = form.versionId === 'ALL';
      const res = await apiRequest<{ items: LicenseItem[]; count: number }>(
        '/api/v1/admin/licenses/bulk',
        {
          method: 'POST',
          body: {
            count: Number(form.bulkCount),
            prefix: form.prefix.trim() || 'HNP',
            label: form.label.trim() || undefined,
            allVersions,
            versionId: allVersions ? null : form.versionId,
            durationType: form.durationType,
            durationHours: form.durationType === 'CUSTOM' ? Number(form.durationHours) : undefined,
            maxDevices: Number(form.maxDevices) || 1,
          },
        }
      );
      setBulkResult(res.items.map((x) => x.keyCode));
      notify(`Đã tạo hàng loạt ${res.count} KEY thành công!`, 'success');
      fetchLicenses(1);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Tạo hàng loạt KEY thất bại.', 'error');
    }
  };

  const handleLock = async () => {
    if (!lockTarget) return;
    try {
      await apiRequest(`/api/v1/admin/licenses/${lockTarget.id}/lock`, {
        method: 'POST',
        body: { reason: lockReason.trim() || 'KEY đã bị ADMIN khóa.' },
      });
      notify(`Đã khóa KEY ${lockTarget.keyCode}`, 'success');
      setLockTarget(null);
      setLockReason('');
      fetchLicenses(page);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Khóa KEY thất bại.', 'error');
    }
  };

  const handleUnlock = async (lic: LicenseItem) => {
    try {
      await apiRequest(`/api/v1/admin/licenses/${lic.id}/unlock`, { method: 'POST' });
      notify(`Đã mở khóa KEY ${lic.keyCode}`, 'success');
      fetchLicenses(page);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Mở khóa KEY thất bại.', 'error');
    }
  };

  const handleDelete = async (lic: LicenseItem) => {
    if (!confirm(`Xóa vĩnh viễn KEY "${lic.keyCode}"?`)) return;
    try {
      await apiRequest(`/api/v1/admin/licenses/${lic.id}`, { method: 'DELETE' });
      notify(`Đã xóa KEY ${lic.keyCode}`, 'success');
      fetchLicenses(page);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xóa KEY thất bại.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Quản lý KEY bản quyền</h1>
          <p className="text-sm text-slate-400">
            Tổng cộng <span className="text-violet-300 font-bold">{total}</span> KEY trong cơ sở dữ liệu
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => {
              setBulkResult([]);
              setShowBulk(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-white flex items-center gap-2 transition"
          >
            <Layers className="w-4 h-4 text-blue-400" />
            Tạo hàng loạt
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="neon-gradient-btn px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Tạo KEY mới
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchLicenses(1);
          }}
          className="md:col-span-2 relative"
        >
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã KEY, tên ghi chú..."
            className="input-luxury w-full rounded-xl pl-10 pr-20 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1 rounded-lg bg-violet-500/25 text-violet-200 text-xs font-semibold hover:bg-violet-500/40"
          >
            Tìm
          </button>
        </form>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-luxury rounded-xl px-3.5 py-2.5 text-sm"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="UNUSED">Chưa kích hoạt (UNUSED)</option>
          <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
          <option value="EXPIRED">Đã hết hạn (EXPIRED)</option>
          <option value="LOCKED">Bị khóa (LOCKED)</option>
        </select>

        <select
          value={versionFilter}
          onChange={(e) => setVersionFilter(e.target.value)}
          className="input-luxury rounded-xl px-3.5 py-2.5 text-sm"
        >
          <option value="">Tất cả phiên bản</option>
          <option value="ALL">KEY Đa phiên bản (ALL)</option>
          {versions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.02] text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">Mã KEY</th>
                <th className="py-3.5 px-4">Phiên bản</th>
                <th className="py-3.5 px-4">Thời hạn</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4">Kích hoạt / Hết hạn</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Đang tải dữ liệu KEY...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Chưa có KEY nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                items.map((lic) => (
                  <tr key={lic.id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white text-xs sm:text-sm">
                          {lic.keyCode}
                        </span>
                        <button
                          onClick={() => copyText(lic.keyCode)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-violet-500/25 text-slate-400 hover:text-violet-200 transition"
                          title="Sao chép KEY"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {lic.label && <div className="text-[11px] text-slate-400 mt-0.5">{lic.label}</div>}
                    </td>

                    <td className="py-3.5 px-4 text-xs">
                      <span className="px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-200 font-semibold">
                        {lic.allVersions ? 'TẤT CẢ PHIÊN BẢN' : lic.version?.name || 'N/A'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-xs text-slate-300">
                      {lic.durationType === 'PERMANENT'
                        ? 'PERMANENT'
                        : lic.durationType === 'CUSTOM'
                        ? `${lic.durationHours} giờ`
                        : DURATION_OPTIONS.find((d) => d.value === lic.durationType)?.label}
                      <div className="text-[11px] text-slate-500">
                        Thiết bị: {lic.activations?.length ?? 0}/{lic.maxDevices}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          STATUS_BADGE[lic.status] || ''
                        }`}
                      >
                        {lic.status === 'ACTIVE' && lic.durationType === 'PERMANENT'
                          ? 'PERMANENT'
                          : lic.status}
                      </span>
                      {lic.lockedReason && lic.status === 'LOCKED' && (
                        <div className="text-[11px] text-rose-400 mt-1 max-w-[180px] truncate">
                          {lic.lockedReason}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs font-mono text-slate-400">
                      <div>
                        KH: {lic.activatedAt ? new Date(lic.activatedAt).toLocaleString('vi-VN') : 'Chưa dùng'}
                      </div>
                      <div className="text-slate-300">
                        HH:{' '}
                        {lic.durationType === 'PERMANENT'
                          ? 'Vĩnh viễn'
                          : lic.expiresAt
                          ? new Date(lic.expiresAt).toLocaleString('vi-VN')
                          : 'Tính khi kích hoạt'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {lic.status === 'LOCKED' ? (
                          <button
                            onClick={() => handleUnlock(lic)}
                            className="p-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30"
                            title="Mở khóa KEY"
                          >
                            <Unlock className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setLockTarget(lic);
                              setLockReason('');
                            }}
                            className="p-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30"
                            title="Khóa KEY"
                          >
                            <Lock className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(lic)}
                          className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30"
                          title="Xóa KEY"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3.5 border-t border-white/[0.06] flex items-center justify-between text-xs text-slate-400">
          <span>
            Trang <strong className="text-white">{page}</strong> / {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => fetchLicenses(page - 1)}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => fetchLicenses(page + 1)}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Create Single Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="glass-card rounded-3xl max-w-lg w-full p-6 space-y-5 border border-violet-500/30">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Tạo KEY bản quyền mới</h3>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSingle} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-400">Tự đặt mã KEY (tùy chọn)</label>
                  <input
                    type="text"
                    value={form.keyCode}
                    onChange={(e) => setForm({ ...form, keyCode: e.target.value })}
                    placeholder="Để trống để tự sinh"
                    className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1 font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400">Tiền tố tự sinh</label>
                  <input
                    type="text"
                    value={form.prefix}
                    onChange={(e) => setForm({ ...form, prefix: e.target.value })}
                    placeholder="HNP"
                    className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400">Tên ghi chú / Khách hàng</label>
                <input
                  type="text"
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  placeholder="VD: Khách VIP tháng 12"
                  className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-400">Phiên bản tương thích</label>
                  <select
                    value={form.versionId}
                    onChange={(e) => setForm({ ...form, versionId: e.target.value })}
                    className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                  >
                    <option value="ALL">Tất cả phiên bản</option>
                    {versions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-400">Thời hạn KEY</label>
                  <select
                    value={form.durationType}
                    onChange={(e) =>
                      setForm({ ...form, durationType: e.target.value as LicenseDurationType })
                    }
                    className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                  >
                    {DURATION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {form.durationType === 'CUSTOM' && (
                <div>
                  <label className="text-xs font-semibold text-slate-400">Số giờ sử dụng tùy chỉnh</label>
                  <input
                    type="number"
                    min={1}
                    value={form.durationHours}
                    onChange={(e) => setForm({ ...form, durationHours: Number(e.target.value) })}
                    className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-400">Giới hạn thiết bị</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={form.maxDevices}
                  onChange={(e) => setForm({ ...form, maxDevices: Number(e.target.value) })}
                  className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/5 text-slate-300 text-xs font-bold"
                >
                  Hủy
                </button>
                <button type="submit" className="neon-gradient-btn px-5 py-2.5 rounded-xl text-xs font-bold text-white">
                  Khởi tạo KEY
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Create Modal */}
      {showBulk && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="glass-card rounded-3xl max-w-lg w-full p-6 space-y-5 border border-blue-500/30">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Tạo hàng loạt KEY</h3>
              <button onClick={() => setShowBulk(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {bulkResult.length > 0 ? (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  Đã tạo thành công {bulkResult.length} KEY!
                </div>
                <textarea
                  readOnly
                  rows={8}
                  value={bulkResult.join('\n')}
                  className="input-luxury w-full rounded-xl p-3 font-mono text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => copyText(bulkResult.join('\n'))}
                    className="neon-gradient-btn px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5"
                  >
                    <Copy className="w-4 h-4" />
                    Sao chép toàn bộ
                  </button>
                  <button
                    onClick={() => setShowBulk(false)}
                    className="px-4 py-2.5 rounded-xl bg-white/5 text-slate-300 text-xs font-bold"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateBulk} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-400">Số lượng (1 - 500)</label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={form.bulkCount}
                      onChange={(e) => setForm({ ...form, bulkCount: Number(e.target.value) })}
                      className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400">Tiền tố</label>
                    <input
                      type="text"
                      value={form.prefix}
                      onChange={(e) => setForm({ ...form, prefix: e.target.value })}
                      className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1 font-mono"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-400">Phiên bản</label>
                    <select
                      value={form.versionId}
                      onChange={(e) => setForm({ ...form, versionId: e.target.value })}
                      className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                    >
                      <option value="ALL">Tất cả phiên bản</option>
                      {versions.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400">Thời hạn</label>
                    <select
                      value={form.durationType}
                      onChange={(e) =>
                        setForm({ ...form, durationType: e.target.value as LicenseDurationType })
                      }
                      className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                    >
                      {DURATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {form.durationType === 'CUSTOM' && (
                  <div>
                    <label className="text-xs font-semibold text-slate-400">Số giờ tùy chỉnh</label>
                    <input
                      type="number"
                      min={1}
                      value={form.durationHours}
                      onChange={(e) => setForm({ ...form, durationHours: Number(e.target.value) })}
                      className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                    />
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowBulk(false)}
                    className="px-4 py-2.5 rounded-xl bg-white/5 text-slate-300 text-xs font-bold"
                  >
                    Hủy
                  </button>
                  <button type="submit" className="neon-gradient-btn px-5 py-2.5 rounded-xl text-xs font-bold text-white">
                    Sinh hàng loạt KEY
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Lock Modal */}
      {lockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="glass-card rounded-3xl max-w-md w-full p-6 space-y-4 border border-amber-500/35">
            <h3 className="text-lg font-bold text-white">Khóa KEY {lockTarget.keyCode}</h3>
            <p className="text-xs text-slate-400">
              Thiết bị đang sử dụng KEY này sẽ lập tức bị ngắt kết nối và đóng Floating Panel.
            </p>
            <input
              type="text"
              value={lockReason}
              onChange={(e) => setLockReason(e.target.value)}
              placeholder="Nhập lý do khóa (tùy chọn)..."
              className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setLockTarget(null)}
                className="px-4 py-2 rounded-xl bg-white/5 text-slate-300 text-xs font-bold"
              >
                Hủy
              </button>
              <button
                onClick={handleLock}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                Xác nhận khóa KEY
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
