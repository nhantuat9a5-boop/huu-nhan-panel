import React, { useEffect, useState } from 'react';
import { Plus, Music, ArrowUp, ArrowDown, Trash2, X, Play, Pause, Pencil } from 'lucide-react';
import { apiRequest, resolveAssetUrl } from '../lib/api';
import { MusicTrack } from '../types';
import { FileUploadField } from '../components/FileUploadField';
import { useToast } from '../context/ToastContext';

export const MusicPage: React.FC = () => {
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioEl] = useState(() => new Audio());

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MusicTrack | null>(null);
  const [form, setForm] = useState({
    title: '',
    artist: '',
    description: '',
    audioUrl: '',
    coverUrl: '',
    durationSeconds: 0,
    fileSizeBytes: 0,
    mimeType: 'audio/mpeg',
    isActive: true,
  });

  const { notify } = useToast();

  const loadTracks = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ items: MusicTrack[] }>('/api/v1/admin/music');
      setTracks(res.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải danh sách nhạc.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTracks();
    const onEnded = () => setPlayingId(null);
    audioEl.addEventListener('ended', onEnded);
    return () => {
      audioEl.pause();
      audioEl.removeEventListener('ended', onEnded);
    };
  }, []);

  const togglePlay = (track: MusicTrack) => {
    if (playingId === track.id) {
      audioEl.pause();
      setPlayingId(null);
      return;
    }
    audioEl.src = resolveAssetUrl(track.audioUrl);
    audioEl.play().catch(() => notify('Không thể phát tệp âm thanh này.', 'error'));
    setPlayingId(track.id);
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      artist: '',
      description: '',
      audioUrl: '',
      coverUrl: '',
      durationSeconds: 0,
      fileSizeBytes: 0,
      mimeType: 'audio/mpeg',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (track: MusicTrack) => {
    setEditing(track);
    setForm({
      title: track.title,
      artist: track.artist,
      description: track.description || '',
      audioUrl: track.audioUrl,
      coverUrl: track.coverUrl || '',
      durationSeconds: track.durationSeconds,
      fileSizeBytes: track.fileSizeBytes,
      mimeType: track.mimeType,
      isActive: track.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.audioUrl) {
      notify('Vui lòng tải lên tệp nhạc hoặc nhập URL âm thanh.', 'error');
      return;
    }
    try {
      if (editing) {
        await apiRequest(`/api/v1/admin/music/${editing.id}`, { method: 'PATCH', body: form });
        notify('Đã cập nhật bài hát!', 'success');
      } else {
        await apiRequest('/api/v1/admin/music', { method: 'POST', body: form });
        notify('Đã thêm bài hát vào kho nhạc!', 'success');
      }
      setModalOpen(false);
      loadTracks();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu bài hát thất bại.', 'error');
    }
  };

  const toggleActive = async (track: MusicTrack) => {
    await apiRequest(`/api/v1/admin/music/${track.id}`, {
      method: 'PATCH',
      body: { isActive: !track.isActive },
    });
    notify('Đã cập nhật trạng thái phát.', 'info');
    loadTracks();
  };

  const move = async (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= tracks.length) return;
    const copy = [...tracks];
    const [m] = copy.splice(idx, 1);
    copy.splice(target, 0, m);
    setTracks(copy);
    await apiRequest('/api/v1/admin/music/reorder', {
      method: 'PATCH',
      body: { orderedIds: copy.map((t) => t.id) },
    });
    notify('Đã cập nhật thứ tự playlist.', 'info');
  };

  const handleDelete = async (track: MusicTrack) => {
    if (!confirm(`Xóa bài hát "${track.title}"?`)) return;
    if (playingId === track.id) {
      audioEl.pause();
      setPlayingId(null);
    }
    await apiRequest(`/api/v1/admin/music/${track.id}`, { method: 'DELETE' });
    notify('Đã xóa bài hát.', 'success');
    loadTracks();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Quản lý Kho Nhạc Panel</h1>
          <p className="text-sm text-slate-400">
            Upload nhạc & ảnh bìa cho TAB 02 — MUSIC (Media3 / ExoPlayer trên Android)
          </p>
        </div>
        <button
          onClick={openCreate}
          className="neon-gradient-btn px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" />
          Thêm bài hát
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="glass-card rounded-2xl h-24 animate-pulse" />
          ))}
        </div>
      ) : tracks.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-slate-400">
          Chưa có bài hát nào trong playlist. Hãy tải lên bài hát đầu tiên!
        </div>
      ) : (
        <div className="space-y-3">
          {tracks.map((track, idx) => (
            <div
              key={track.id}
              className="glass-card glass-card-hover rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <div className="flex items-center gap-4 flex-1 min-w-0">
                <button
                  onClick={() => togglePlay(track)}
                  className="relative w-14 h-14 rounded-xl overflow-hidden bg-gradient-to-br from-violet-600/30 to-blue-600/30 border border-white/10 shrink-0 group flex items-center justify-center"
                >
                  {track.coverUrl ? (
                    <img src={resolveAssetUrl(track.coverUrl)} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Music className="w-6 h-6 text-violet-300" />
                  )}
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-90 group-hover:opacity-100">
                    {playingId === track.id ? (
                      <Pause className="w-5 h-5 text-white" />
                    ) : (
                      <Play className="w-5 h-5 text-white ml-0.5" />
                    )}
                  </div>
                </button>
                <div className="min-w-0">
                  <div className="font-bold text-white text-sm truncate">{track.title}</div>
                  <div className="text-xs text-violet-300 truncate">{track.artist}</div>
                  {track.description && (
                    <div className="text-xs text-slate-400 truncate mt-0.5">{track.description}</div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  onClick={() => toggleActive(track)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    track.isActive
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-slate-800 border-white/10 text-slate-400'
                  }`}
                >
                  {track.isActive ? 'Đang bật' : 'Đã tắt'}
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
                  disabled={idx === tracks.length - 1}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 disabled:opacity-30"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  onClick={() => openEdit(track)}
                  className="p-2 rounded-lg bg-blue-500/15 hover:bg-blue-500/30 text-blue-300"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(track)}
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
                {editing ? 'Chỉnh sửa bài hát' : 'Tải lên bài hát mới'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-400">Tên bài hát</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400">Nghệ sĩ</label>
                  <input
                    required
                    value={form.artist}
                    onChange={(e) => setForm({ ...form, artist: e.target.value })}
                    className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400">Mô tả ngắn</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input-luxury w-full rounded-xl px-3.5 py-2.5 text-sm mt-1"
                />
              </div>

              <FileUploadField
                label="Tệp âm thanh (MP3 / WAV / OGG / M4A, tối đa 30MB)"
                value={form.audioUrl}
                onChange={(url, meta) =>
                  setForm({
                    ...form,
                    audioUrl: url,
                    fileSizeBytes: meta?.sizeBytes ?? form.fileSizeBytes,
                    mimeType: meta?.mimeType ?? form.mimeType,
                  })
                }
                kind="audio"
                assetType="AUDIO"
              />

              <FileUploadField
                label="Ảnh bìa (Cover Art)"
                value={form.coverUrl}
                onChange={(url) => setForm({ ...form, coverUrl: url })}
                kind="image"
                assetType="IMAGE"
              />

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="accent-violet-500"
                />
                Hiển thị trong Playlist trên App
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/5 text-slate-300 text-xs font-bold"
                >
                  Hủy
                </button>
                <button type="submit" className="neon-gradient-btn px-5 py-2.5 rounded-xl text-xs font-bold text-white">
                  Lưu bài hát
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
