import React, { useEffect, useState } from 'react';
import { Download, Ban, CheckCircle, KeyRound, Smartphone, FileClock } from 'lucide-react';
import { apiRequest, getApiBaseUrl, getAuthToken } from '../lib/api';
import { ActivityLogItem, DeviceUser } from '../types';
import { useToast } from '../context/ToastContext';

export const UsersAndLogsPage: React.FC = () => {
  const [users, setUsers] = useState<DeviceUser[]>([]);
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const { notify } = useToast();

  const loadData = async () => {
    setLoading(true);
    try {
      const [uRes, lRes] = await Promise.all([
        apiRequest<{ items: DeviceUser[] }>('/api/v1/admin/users?limit=50'),
        apiRequest<{ items: ActivityLogItem[] }>('/api/v1/admin/logs?limit=50'),
      ]);
      setUsers(uRes.items);
      setLogs(lRes.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải dữ liệu.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleBan = async (user: DeviceUser) => {
    try {
      await apiRequest(`/api/v1/admin/users/${user.id}/ban`, {
        method: 'PATCH',
        body: {
          isBanned: !user.isBanned,
          banReason: !user.isBanned ? 'Thiết bị bị ADMIN chặn.' : null,
        },
      });
      notify(!user.isBanned ? 'Đã chặn thiết bị!' : 'Đã gỡ chặn thiết bị!', 'success');
      loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Thao tác thất bại.', 'error');
    }
  };

  const exportBackup = async () => {
    try {
      const token = getAuthToken();
      const res = await fetch(`${getApiBaseUrl()}/api/v1/admin/backup/export`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Không thể tải bản sao lưu.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `huu-nhan-panel-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Đã tải bản sao lưu dữ liệu JSON!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi sao lưu.', 'error');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/admin/auth/change-password', {
        method: 'POST',
        body: pwForm,
      });
      setPwForm({ currentPassword: '', newPassword: '' });
      notify('Đổi mật khẩu quản trị thành công!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại.', 'error');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Thiết bị, Nhật ký & Bảo mật</h1>
          <p className="text-sm text-slate-400">
            Quản lý thiết bị Android kích hoạt, nhật ký hoạt động và sao lưu dữ liệu máy chủ
          </p>
        </div>
        <button
          onClick={exportBackup}
          className="neon-gradient-btn px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 self-start"
        >
          <Download className="w-4 h-4" />
          Sao lưu JSON Database
        </button>
      </div>

      {/* Devices Table */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-violet-400" />
          <h2 className="text-base font-bold text-white">Thiết bị Android đã kích hoạt ({users.length})</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Thiết bị</th>
                <th className="py-3 pr-4">Android / App</th>
                <th className="py-3 pr-4">KEY gần nhất</th>
                <th className="py-3 pr-4">IP / Hoạt động</th>
                <th className="py-3 text-right">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    Đang tải...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    Chưa có thiết bị nào kích hoạt KEY.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4">
                      <div className="font-bold text-white text-xs">{u.deviceModel || 'Android Device'}</div>
                      <div className="text-[11px] font-mono text-slate-500">{u.deviceId}</div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-300">
                      Android {u.androidVersion || '?'} · {u.appVersion || 'v1.0'}
                    </td>
                    <td className="py-3 pr-4 text-xs font-mono text-violet-300">
                      {u.activations[0]?.license.keyCode || '-'}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-400">
                      <div className="font-mono">{u.lastIp || '-'}</div>
                      <div className="text-[11px]">{new Date(u.lastSeenAt).toLocaleString('vi-VN')}</div>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => toggleBan(u)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border ${
                          u.isBanned
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                        }`}
                      >
                        {u.isBanned ? (
                          <>
                            <CheckCircle className="w-3.5 h-3.5" /> Gỡ chặn
                          </>
                        ) : (
                          <>
                            <Ban className="w-3.5 h-3.5" /> Chặn máy
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Password & Activity Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={changePassword} className="glass-card rounded-2xl p-6 space-y-4 self-start">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-blue-400" />
            <h2 className="text-base font-bold text-white">Đổi mật khẩu ADMIN</h2>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400">Mật khẩu hiện tại</label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400">Mật khẩu mới (&ge; 8 ký tự)</label>
            <input
              type="password"
              required
              minLength={8}
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
            />
          </div>
          <button
            type="submit"
            className="neon-gradient-btn w-full py-2.5 rounded-xl text-xs font-bold text-white"
          >
            Cập nhật mật khẩu
          </button>
        </form>

        <div className="lg:col-span-2 glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileClock className="w-5 h-5 text-violet-400" />
            <h2 className="text-base font-bold text-white">Nhật ký hệ thống (50 bản ghi mới nhất)</h2>
          </div>
          <div className="max-h-96 overflow-y-auto divide-y divide-white/[0.05]">
            {logs.map((l) => (
              <div key={l.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <span className="font-mono text-blue-300 font-semibold">{l.action}</span>
                  <span className="text-slate-400 ml-2">by {l.actorName || l.actorType}</span>
                </div>
                <span className="text-[11px] text-slate-500 font-mono shrink-0">
                  {new Date(l.createdAt).toLocaleString('vi-VN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
