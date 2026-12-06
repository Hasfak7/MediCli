import {
  getValidTabToken,
  isPublicApiRequest,
  isTabSessionInvalidated,
  notifyCurrentTabLogout,
} from '@/lib/authSession';

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

export interface ApiError {
  status: number;
  message: string;
  details?: Record<string, string>;
}

export async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const isBrowser = typeof window !== 'undefined';
  const isPublic = isPublicApiRequest(endpoint, options.method || 'GET');
  let token: string | null = null;

  if (isBrowser) {
    if (isTabSessionInvalidated()) {
      notifyCurrentTabLogout();
      if (!isPublic) {
        const err: ApiError = {
          status: 401,
          message: 'Your session has been logged out. Please sign in again.',
        };
        throw err;
      }
    }

    token = getValidTabToken();
    if (!token && !isPublic) {
      notifyCurrentTabLogout();
      const err: ApiError = {
        status: 401,
        message: 'Authentication required. Please sign in again.',
      };
      throw err;
    }
  }

  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && isBrowser && !isPublic) {
    notifyCurrentTabLogout();
  }

  if (res.status === 204) {
    return {} as T;
  }

  if (!res.ok) {
    let errorData: Partial<ApiError> = {};
    try {
      errorData = await res.json();
    } catch {
      errorData = { message: res.statusText };
    }
    const err: ApiError = {
      status: res.status,
      message: errorData.message || 'An unexpected error occurred',
      details: errorData.details,
    };
    throw err;
  }

  return res.json();
}

