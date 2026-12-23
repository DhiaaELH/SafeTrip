// Talks to the SafeTrip server on Oracle Cloud.
import { API_URL, DIRECT_URL } from './config';

let token = null;
let onUnauthorized = () => {};

export const getToken = () => token;
export const setToken = (t) => {
  token = t;
};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

export class ApiError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

// Server addresses to try, in order: the relay, then the server itself (when they differ).
// The one that answered last is tried first next time.
const BASES = [...new Set([API_URL, DIRECT_URL])];
let baseIndex = 0;
export const currentBase = () => BASES[baseIndex];

async function send(base, path, method, body, timeout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(base + path, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function api(path, { method = 'GET', body, timeout = 15000 } = {}) {
  let res;
  for (let i = 0; i < BASES.length && !res; i++) {
    const idx = (baseIndex + i) % BASES.length;
    try {
      // With a second address to try, give the first one less time.
      res = await send(BASES[idx], path, method, body, BASES.length > 1 && i === 0 ? Math.min(timeout, 8000) : timeout);
      baseIndex = idx;
    } catch {
      // unreachable: try the next address
    }
  }
  if (!res) throw new ApiError('network', 0);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(data.error || 'generic', res.status);
  }
  return data;
}

export const get = (p) => api(p);
export const post = (p, body = {}) => api(p, { method: 'POST', body });
export const patch = (p, body = {}) => api(p, { method: 'PATCH', body });
export const put = (p, body = {}) => api(p, { method: 'PUT', body });
export const del = (p) => api(p, { method: 'DELETE' });
