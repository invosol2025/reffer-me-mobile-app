export type Profile = { id: number; role: 'CUSTOMER' | 'FREELANCER' | 'ADMIN'; fullName: string; email: string; mobile: string; approvalStatus: string };
export type Session = { accessToken: string; refreshToken?: string; profile: Profile; expiresIn: number };
export type DraftCredential = { userId: number; draftToken: string; expiresAt: string };
export type ResetCredential = { token: string; expiresAt: string };
export type OtpReceipt = { resendAfterSeconds: number; expiresInSeconds: number; verified?: boolean };
export type Submission = { userId: number; statusToken: string; expiresAt: string };

export class ApiError extends Error {
  constructor(message: string, public status = 0, public code = 'NETWORK_ERROR') { super(message); }
}
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';

type Options = {
  baseUrl: string;
  native: boolean;
  fetcher?: typeof fetch;
  loadRefresh: () => Promise<string | null>;
  saveRefresh: (token: string | null) => Promise<void>;
};

export function createAuthClient(options: Options) {
  const fetcher = options.fetcher ?? fetch;
  let session: Session | null = null;
  let generation = 0;
  let refreshing: Promise<Session | null> | null = null;
  let persistence = Promise.resolve();
  const listeners = new Set<(value: Session | null) => void>();
  const persist = (token: string | null) => {
    persistence = persistence.catch(() => {}).then(() => options.saveRefresh(token));
    return persistence;
  };
  const publish = (value: Session | null) => { session = value; listeners.forEach(listener => listener(value)); };

  async function request<T>(path: string, init: RequestInit = {}, token?: string, timeoutMs = 30000): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(options.baseUrl + path, { ...init, headers, credentials: options.native ? 'omit' : 'include', signal: controller.signal });
      if (response.status === 204) return undefined as T;
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new ApiError(body?.error?.message ?? 'The request could not be completed. Please try again.', response.status, body?.error?.code);
      if (!body || !('data' in body)) throw new ApiError('The API returned an unexpected response.', response.status, 'INVALID_RESPONSE');
      return body.data as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(controller.signal.aborted ? 'The request timed out. Please try again.' : 'Cannot reach the server. Check your connection and try again.');
    } finally { clearTimeout(timer); }
  }
  const json = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

  async function refresh({ timeoutMs = 30000 }: { timeoutMs?: number } = {}): Promise<Session | null> {
    if (refreshing) return refreshing;
    const epoch = generation;
    const job = (async () => {
      try {
        const token = session?.refreshToken ?? (options.native ? await options.loadRefresh() : null);
        if (epoch !== generation) return null;
        if (options.native && !token) return null;
        const next = await request<Session>(options.native ? '/auth/mobile/refresh' : '/auth/refresh', json('POST', options.native ? { refreshToken: token } : undefined), undefined, timeoutMs);
        if (epoch !== generation) return null;
        if (options.native) await persist(next.refreshToken ?? null);
        if (epoch !== generation) return null;
        publish(next);
        return next;
      } catch (error) {
        if (epoch === generation) {
          publish(null);
          // A connection failure does not invalidate the saved login. Keep it
          // for a later retry; only an explicit auth rejection clears it.
          if (options.native && error instanceof ApiError && [401, 403].includes(error.status)) await persist(null);
        }
        // An anonymous browser refresh is expected to return 401.
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    })();
    refreshing = job;
    try { return await job; } finally { if (refreshing === job) refreshing = null; }
  }

  async function authenticated<T>(path: string, init?: RequestInit): Promise<T> {
    const epoch = generation;
    const used = session?.accessToken;
    if (!used) throw new ApiError('Please sign in again.', 401, 'SESSION_EXPIRED');
    try { return await request<T>(path, init, used); }
    catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401 || epoch !== generation) throw error;
      const next = session?.accessToken !== used ? session : await refresh();
      if (!next || epoch !== generation) throw new ApiError('Your session expired. Please sign in again.', 401, 'SESSION_EXPIRED');
      return request<T>(path, init, next.accessToken);
    }
  }

  return {
    request, json, authenticated, refresh,
    current: () => session,
    subscribe(listener: (value: Session | null) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    async login(email: string, password: string, role: string) {
      const epoch = ++generation;
      const next = await request<Session>(options.native ? '/auth/mobile/login' : '/auth/login', json('POST', { email: email.trim().toLowerCase(), password, role: role.toUpperCase() }));
      if (epoch !== generation) throw new ApiError('Sign-in was cancelled. Please try again.');
      if (options.native) await persist(next.refreshToken ?? null);
      if (epoch !== generation) throw new ApiError('Sign-in was cancelled. Please try again.');
      publish(next);
      return next;
    },
    async logout() {
      // Refresh first if needed so the server can revoke the current family.
      try { if (session) await authenticated<void>(options.native ? '/auth/mobile/logout' : '/auth/logout', json('POST')); }
      catch (error) {
        // A browser cannot clear an httpOnly cookie locally. Keep the current
        // session and show the error so the user can retry a failed logout.
        if (!options.native && session) throw error;
      }
      generation++; publish(null); if (options.native) await persist(null);
    },
  };
}
