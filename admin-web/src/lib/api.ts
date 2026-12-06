const TOKEN_STORAGE_KEY = 'hnp_admin_jwt';

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function getApiBaseUrl(): string {
  return RAW_BASE;
}

export function resolveAssetUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${RAW_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function getAuthToken(): string | null {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string | null) {
  if (!token) {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return;
  }
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    isFormData?: boolean;
  } = {}
): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {};

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let fetchBody: BodyInit | undefined;
  if (options.body !== undefined) {
    if (options.isFormData && options.body instanceof FormData) {
      fetchBody = options.body;
    } else {
      headers['Content-Type'] = 'application/json';
      fetchBody = JSON.stringify(options.body);
    }
  }

  const res = await fetch(`${RAW_BASE}${path}`, {
    method: options.method || 'GET',
    headers,
    body: fetchBody,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 401 && path !== '/api/v1/admin/auth/login') {
      setAuthToken(null);
      window.dispatchEvent(new Event('hnp-unauthorized'));
    }
    throw new ApiError(
      res.status,
      data.code || 'REQUEST_FAILED',
      data.message || `Yêu cầu thất bại (HTTP ${res.status})`,
      data.details
    );
  }

  return data as T;
}

export async function uploadAssetFile(
  file: File,
  kind: 'image' | 'audio',
  assetType?: string
): Promise<{ publicUrl: string; sizeBytes: number; mimeType: string }> {
  const form = new FormData();
  form.append('file', file);
  if (assetType) {
    form.append('assetType', assetType);
  }
  const res = await apiRequest<{
    success: boolean;
    asset: { publicUrl: string; sizeBytes: number; mimeType: string };
  }>(`/api/v1/admin/uploads/${kind}`, {
    method: 'POST',
    body: form,
    isFormData: true,
  });
  return res.asset;
}
