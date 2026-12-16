import { type Locale } from '../../i18n/preference';

export type Profile = { id: number; role: 'CUSTOMER' | 'FREELANCER' | 'ADMIN'; fullName: string; email: string; mobile: string; approvalStatus: string; preferredLocale?: Locale | null };
export type Session = { accessToken: string; refreshToken?: string; profile: Profile; expiresIn: number };
export type DraftCredential = { userId: number; draftToken: string; expiresAt: string };
export type ResetCredential = { token: string; expiresAt: string };
export type OtpReceipt = { resendAfterSeconds: number; expiresInSeconds: number; verified?: boolean; maskedEmail?: string };
export type Submission = { userId: number; statusToken: string; expiresAt: string };

export class ApiError extends Error {
  constructor(message: string, public status = 0, public code = 'NETWORK_ERROR') { super(message); }
}
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';

function responseErrorMessage(message: unknown, path: string, status: number, code: unknown): string {
  const login = /^\/auth\/(?:mobile\/)?login$/.test(path);
  if (login && (status === 401 || code === 'INVALID_CREDENTIALS' || code === 'INVALID_CREDENTIALS_OR_ACCOUNT_UNAVAILABLE')) return 'Incorrect email or password.';
  // Missing backend routes contain HTTP methods and internal paths, not guidance for the user.
  if (typeof message === 'string' && message.trim() && !/^Cannot\s+(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+\//i.test(message.trim())) return message;
  return /^\/auth\/(?:mobile\/)?login$/.test(path)
    ? 'We could not sign you in. Please try again shortly.'
    : 'We could not complete this request. Please try again shortly.';
}

function unavailableMessage(path: string, method: string): string {
  const route = path.split('?')[0];
  if (/^\/auth\/(?:mobile\/)?login$/.test(route)) return 'Sign in is unavailable right now.';
  if (/^\/auth\/(?:mobile\/)?logout$/.test(route)) return 'We could not sign you out.';
  if (method !== 'GET') return 'We could not complete this action.';
  if (/\/campaigns(?:\/|$)/.test(route)) return 'Campaigns could not be loaded.';
  if (/\/leads(?:\/|$)/.test(route)) return 'Your leads could not be loaded.';
  if (route === '/me/profile') return 'Your profile could not be loaded.';
  if (/\/settings$/.test(route)) return 'Your preferences could not be loaded.';
  if (/\/(?:wallet|withdrawals|earnings|payment-history|payout-accounts)$/.test(route)) return 'Your payment information could not be loaded.';
  if (/\/notifications(?:\/|$)/.test(route)) return 'Notifications could not be loaded.';
  return 'This information is unavailable right now.';
}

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
  let preferenceRevision = 0;
  let refreshing: Promise<Session | null> | null = null;
  let persistence = Promise.resolve();
  const listeners = new Set<(value: Session | null) => void>();
  const persist = (token: string | null) => {
    persistence = persistence.catch(() => {}).then(() => options.saveRefresh(token));
    return persistence;
  };
  const publish = (value: Session | null) => { session = value; listeners.forEach(listener => listener(value)); };

  async function request<T>(path: string, init: RequestInit = {}, token?: string, timeoutMs = 30000, binary = false): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(options.baseUrl + path, { ...init, headers, credentials: options.native ? 'omit' : 'include', signal: controller.signal });
      if (response.status === 204) return undefined as T;
      if (response.ok && binary) return { bytes: new Uint8Array(await response.arrayBuffer()), mime: response.headers.get('content-type') || 'application/octet-stream' } as T;
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new ApiError(responseErrorMessage(body?.error?.message, path, response.status, body?.error?.code), response.status, body?.error?.code);
      if (!body || typeof body !== 'object' || !('data' in body)) throw new ApiError('We could not load this information. Please try again.', response.status, 'INVALID_RESPONSE');
      return body.data as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(unavailableMessage(path, (init.method ?? 'GET').toUpperCase()), 0, controller.signal.aborted ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR');
    } finally { clearTimeout(timer); }
  }
  const json = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

  async function refresh({ timeoutMs = 30000 }: { timeoutMs?: number } = {}): Promise<Session | null> {
    if (refreshing) return refreshing;
    const epoch = generation;
    const revision = preferenceRevision;
    const job = (async () => {
      try {
        const token = session?.refreshToken ?? (options.native ? await options.loadRefresh() : null);
        if (epoch !== generation) return null;
        if (options.native && !token) return null;
        const next = await request<Session>(options.native ? '/auth/mobile/refresh' : '/auth/refresh', json('POST', options.native ? { refreshToken: token } : undefined), undefined, timeoutMs);
        if (epoch !== generation) return null;
        if (options.native) await persist(next.refreshToken ?? null);
        if (epoch !== generation) return null;
        if (revision !== preferenceRevision && session?.profile.id === next.profile.id) {
          next.profile.preferredLocale = session.profile.preferredLocale;
        }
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

  async function authenticated<T>(path: string, init?: RequestInit, binary = false): Promise<T> {
    const epoch = generation;
    const used = session?.accessToken;
    if (!used) throw new ApiError('Please sign in again.', 401, 'SESSION_EXPIRED');
    try {
      const result = await request<T>(path, init, used, 30000, binary);
      if (path === '/me/profile' && epoch === generation && session?.accessToken === used && result && typeof result === 'object') {
        const profile = result as Record<string, unknown>;
        if (profile.id === session.profile.id && typeof profile.fullName === 'string' && typeof profile.mobile === 'string' && (profile.fullName !== session.profile.fullName || profile.mobile !== session.profile.mobile)) {
          publish({ ...session, profile: { ...session.profile, fullName: profile.fullName, mobile: profile.mobile } });
        }
      }
      return result;
    }
    catch (error) {
      const rejected = error instanceof ApiError && (error.status === 401 || error.status === 403 && error.code === 'ACCOUNT_IS_UNAVAILABLE');
      if (!rejected || epoch !== generation || session?.accessToken !== used) throw error;
      // A rejected API credential ends this login. Do not silently refresh it.
      generation++;
      publish(null);
      if (options.native) await persist(null);
      throw new ApiError('Please sign in again.', 401, 'SESSION_EXPIRED');
    }
  }

  return {
    request, json, authenticated, refresh,
    download: (path: string) => authenticated<{ bytes: Uint8Array; mime: string }>(path, undefined, true),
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
    async saveLanguage(preferredLocale: Locale, accountId: number) {
      const epoch = generation;
      if (session?.profile.id !== accountId) throw new ApiError('Please sign in again.', 401, 'SESSION_EXPIRED');
      const saved = await authenticated<{ preferredLocale: Locale }>('/auth/preferences', json('PATCH', { preferredLocale }));
      if (saved?.preferredLocale !== preferredLocale) {
        throw new ApiError('We could not complete this request. Please try again shortly.', 0, 'INVALID_RESPONSE');
      }
      if (epoch !== generation || session?.profile.id !== accountId) throw new ApiError('Please sign in again.', 401, 'SESSION_EXPIRED');
      preferenceRevision++;
      publish({ ...session, profile: { ...session.profile, preferredLocale } });
    },
    async logout() {
      // Revoke the current family while this API credential is still accepted.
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
