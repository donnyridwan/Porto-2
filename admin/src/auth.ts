import { CMS_API } from './config';

export interface AuthStatus {
  hasUser: boolean;
  authenticated: boolean;
  username: string | null;
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${CMS_API}${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

export const getAuthStatus = () => req<AuthStatus>('/auth', { cache: 'no-store' });

export const setupAdmin = (username: string, password: string) =>
  req<{ ok: boolean; username: string }>('/auth/setup', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });

export const loginAdmin = (username: string, password: string) =>
  req<{ ok: boolean; username: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });

export const logoutAdmin = () => req<{ ok: boolean }>('/auth/logout', { method: 'POST' });
