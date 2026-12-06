import React, { useRef, useState } from 'react';
import { Upload, Loader2, X, Music, Image as ImageIcon } from 'lucide-react';
import { resolveAssetUrl, uploadAssetFile } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface FileUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string, meta?: { sizeBytes: number; mimeType: string }) => void;
  kind: 'image' | 'audio';
  assetType?: string;
  placeholder?: string;
}

export const FileUploadField: React.FC<FileUploadFieldProps> = ({
  label,
  value,
  onChange,
  kind,
  assetType,
  placeholder,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const { notify } = useToast();

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const maxMb = kind === 'audio' ? 30 : 10;
    if (file.size > maxMb * 1024 * 1024) {
      notify(`Tệp vượt quá dung lượng tối đa ${maxMb}MB.`, 'error');
      return;
    }

    setUploading(true);
    try {
      const asset = await uploadAssetFile(file, kind, assetType);
      onChange(asset.publicUrl, { sizeBytes: asset.sizeBytes, mimeType: asset.mimeType });
      notify('Tải tệp lên máy chủ thành công!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải tệp lên.', 'error');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder || (kind === 'audio' ? '/uploads/audio/...' : 'https://... hoặc tải lên')}
          className="input-luxury flex-1 rounded-xl px-3.5 py-2.5 text-sm"
        />
        <input
          ref={inputRef}
          type="file"
          accept={kind === 'audio' ? 'audio/*' : 'image/*'}
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="px-3.5 py-2.5 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/35 text-violet-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          {uploading ? 'Đang tải...' : 'Tải lên'}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 text-slate-400 hover:text-rose-300 transition"
            title="Xóa"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {value && kind === 'image' && (
        <div className="mt-2 flex items-center gap-3 p-2 rounded-xl bg-black/30 border border-white/5">
          <img
            src={resolveAssetUrl(value)}
            alt={label}
            className="w-12 h-12 rounded-lg object-cover border border-white/10 bg-slate-900"
          />
          <div className="text-xs text-slate-400 truncate flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span className="truncate">{value}</span>
          </div>
        </div>
      )}

      {value && kind === 'audio' && (
        <div className="mt-2 p-2.5 rounded-xl bg-black/30 border border-white/5 flex items-center gap-3">
          <Music className="w-4 h-4 text-blue-400 shrink-0" />
          <audio controls src={resolveAssetUrl(value)} className="h-8 w-full" />
        </div>
      )}
    </div>
  );
};
