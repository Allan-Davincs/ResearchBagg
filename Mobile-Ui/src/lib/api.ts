import { Platform } from 'react-native';

import { clearSession, readSession, writeSession } from './storage';

const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

function defaultApiUrl() {
  if (Platform.OS === 'android') return 'http://10.0.2.2:4000/api/v1';
  return 'http://localhost:4000/api/v1';
}

export const API_URL = (configuredUrl || defaultApiUrl()).replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details: unknown = null,
  ) {
    super(message);
  }
}

interface StoredTokens {
  accessToken?: string;
  refreshToken?: string;
}

const TOKEN_KEY = 'researchbag.tokens';
let tokens: StoredTokens = {};
let loaded = false;
let refreshPromise: Promise<boolean> | null = null;
const unauthorizedListeners = new Set<() => void>();

export async function loadTokens() {
  if (loaded) return tokens;
  const raw = await readSession(TOKEN_KEY);
  try {
    tokens = raw ? (JSON.parse(raw) as StoredTokens) : {};
  } catch {
    tokens = {};
  }
  loaded = true;
  return tokens;
}

export async function setTokens(next: StoredTokens | null) {
  tokens = next ?? {};
  loaded = true;
  if (next?.accessToken) await writeSession(JSON.stringify(tokens), TOKEN_KEY);
  else await clearSession(TOKEN_KEY);
}

export function hasTokens() {
  return Boolean(tokens.accessToken);
}

export function onUnauthorized(listener: () => void) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

async function refreshTokens() {
  if (!tokens.refreshToken) return false;
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(`${API_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: tokens.refreshToken }),
        });
        if (!response.ok) {
          await setTokens(null);
          return false;
        }
        const data = (await response.json()) as StoredTokens;
        await setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
        return true;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
}

export async function api<T = unknown>(path: string, options: RequestOptions = {}, retry = true): Promise<T> {
  await loadTokens();
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.auth !== false && tokens.accessToken) headers.Authorization = `Bearer ${tokens.accessToken}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach ResearchBag. Check your connection and try again.');
  }

  if (response.status === 401 && retry && tokens.refreshToken && !path.startsWith('/auth/')) {
    const refreshed = await refreshTokens();
    if (refreshed) return api<T>(path, options, false);
    unauthorizedListeners.forEach((listener) => listener());
  }

  const text = await response.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const error = data?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'REQUEST_ERROR',
      error?.message ?? 'Something went wrong. Try again.',
      error?.details ?? null,
    );
  }
  return data as T;
}

export async function uploadToSignedUrl(url: string, fileUri: string, contentType: string, headers: Record<string, string> = {}) {
  const fileResponse = await fetch(fileUri);
  const blob = await fileResponse.blob();
  const response = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': contentType, ...headers },
    body: blob,
  });
  if (!response.ok) {
    throw new ApiError(response.status, 'UPLOAD_FAILED', "Couldn't upload file. Check your connection and tap to retry.");
  }
}
