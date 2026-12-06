import React, { useEffect, useState } from 'react';
import {
  KeyRound,
  CheckCircle2,
  Clock3,
  Lock,
  Users,
  Zap,
  Server,
  RefreshCw,
  Activity,
  Cpu,
  Radio,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { apiRequest } from '../lib/api';
import { DashboardData } from '../types';
import { useToast } from '../context/ToastContext';

function formatUptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m`;
}

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const { notify } = useToast();

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean } & DashboardData>('/api/v1/admin/dashboard');
      setData(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể tải dữ liệu Dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const kpis = data
    ? [
        { label: 'Tổng KEY', value: data.stats.totalKeys, icon: KeyRound, accent: 'from-violet-500 to-indigo-500' },
        { label: 'KEY Hoạt động', value: data.stats.activeKeys, icon: CheckCircle2, accent: 'from-emerald-500 to-teal-500' },
        { label: 'KEY Hết hạn', value: data.stats.expiredKeys, icon: Clock3, accent: 'from-amber-500 to-orange-500' },
        { label: 'KEY Bị khóa', value: data.stats.lockedKeys, icon: Lock, accent: 'from-rose-500 to-pink-500' },
        { label: 'Tổng Người dùng', value: data.stats.totalUsers, icon: Users, accent: 'from-blue-500 to-cyan-500' },
        { label: 'Lượt Kích hoạt', value: data.stats.totalActivations, icon: Zap, accent: 'from-fuchsia-500 to-violet-500' },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Tổng quan hệ thống</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Theo dõi KEY, thiết bị kích hoạt và trạng thái máy chủ theo thời gian thực
          </p>
        </div>
        <button
          onClick={loadDashboard}
          disabled={loading}
          className="px-4 py-2.5 rounded-xl glass-card hover:border-violet-500/40 text-xs font-bold text-slate-200 flex items-center gap-2 self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 text-violet-400 ${loading ? 'animate-spin' : ''}`} />
          Làm mới dữ liệu
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {loading && !data
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="glass-card rounded-2xl p-5 h-28 animate-pulse" />
            ))
          : kpis.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="glass-card glass-card-hover rounded-2xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-400">{item.label}</span>
                    <div
                      className={`w-9 h-9 rounded-xl bg-gradient-to-br ${item.accent} p-2 flex items-center justify-center shadow-lg`}
                    >
                      <Icon className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-white font-mono">
                    {item.value.toLocaleString('vi-VN')}
                  </div>
                </div>
              );
            })}
      </div>

      {/* Server Health Bar */}
      {data && (
        <div className="glass-card rounded-2xl p-5 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Máy chủ</div>
              <div className="text-sm font-bold text-emerald-300">
                {data.serverStatus.status} · {data.serverStatus.dbLatencyMs}ms DB
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-400">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Uptime</div>
              <div className="text-sm font-bold text-white font-mono">
                {formatUptime(data.serverStatus.uptimeSeconds)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Kết nối Realtime</div>
              <div className="text-sm font-bold text-white font-mono">
                {data.serverStatus.wsConnectedClients} clients
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Bộ nhớ RAM</div>
              <div className="text-sm font-bold text-white font-mono">
                {data.serverStatus.memoryRssMb} MB
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      {data && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 glass-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-bold text-white">Biểu đồ kích hoạt & tạo KEY (14 ngày)</h2>
                <p className="text-xs text-slate-400">Thống kê thực tế từ PostgreSQL</p>
              </div>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.charts.dailyActivity}>
                  <defs>
                    <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="keyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    tickFormatter={(v) => String(v).slice(5)}
                  />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f0f1e',
                      border: '1px solid rgba(139,92,246,0.35)',
                      borderRadius: '12px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="activations"
                    name="Lượt kích hoạt"
                    stroke="#8B5CF6"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#actGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="keysCreated"
                    name="KEY mới tạo"
                    stroke="#3B82F6"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#keyGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 sm:p-6">
            <h2 className="text-base font-bold text-white mb-1">Phân bố theo phiên bản</h2>
            <p className="text-xs text-slate-400 mb-5">FF Thường · FF Max · FF VN</p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.versionDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="code" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f0f1e',
                      border: '1px solid rgba(59,130,246,0.35)',
                      borderRadius: '12px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="licenses" name="KEY" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="activations" name="Kích hoạt" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Recent Activity */}
      {data && (
        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <h2 className="text-base font-bold text-white mb-4">Hoạt động gần đây</h2>
          {data.recentActivity.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Chưa có nhật ký hoạt động nào.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-3 pr-4">Thời gian</th>
                    <th className="py-3 pr-4">Đối tượng</th>
                    <th className="py-3 pr-4">Hành động</th>
                    <th className="py-3 pr-4">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {data.recentActivity.map((log) => (
                    <tr key={log.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 text-xs text-slate-400 font-mono whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString('vi-VN')}
                      </td>
                      <td className="py-3 pr-4 text-xs font-semibold text-white">
                        <span className="px-2 py-0.5 rounded bg-violet-500/15 text-violet-300 mr-2 text-[10px]">
                          {log.actorType}
                        </span>
                        {log.actorName || 'System'}
                      </td>
                      <td className="py-3 pr-4 text-xs font-mono text-blue-300">{log.action}</td>
                      <td className="py-3 pr-4 text-xs text-slate-500 font-mono">{log.ipAddress || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
