/**
 * Resilient API helper with a fast circuit breaker for the optional GCP Socket/Express VM.
 * When running on Vercel in production, calling same-origin `/api/...` resolves immediately
 * (either proxying to the GCP VM if online or serving live Yahoo/serverless fallbacks).
 */

let vmCooldownUntil = 0;

export function getVmBaseUrl(): string {
  const envUrl = import.meta.env.VITE_SOCKET_URL;
  if (envUrl && typeof envUrl === 'string') {
    return envUrl.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.port === '5173') {
    return 'http://localhost:5000';
  }
  return '';
}

export function isLocalHost(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  );
}

export function markVmDown(): void {
  vmCooldownUntil = Date.now() + 60_000;
}

export function isVmInCooldown(): boolean {
  return Date.now() < vmCooldownUntil;
}

export async function fetchWithTimeout(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<Response> {
  const { timeoutMs = 4500, signal: externalSignal, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    return await fetch(url, { ...rest, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Fetches an API path (`/api/...`) reliably:
 * - On Vercel production: prefers same-origin `/api/...` directly (which has serverless fallbacks)
 *   unless `preferVm` is true and VM isn't in cooldown, preventing 21s browser TCP timeouts.
 * - On localhost: tries `http://localhost:5000` (or `VITE_SOCKET_URL`) with a short timeout,
 *   then falls back to `/api/...`.
 */
export async function fetchApi(
  apiPath: string,
  options: RequestInit & { timeoutMs?: number; preferVm?: boolean } = {}
): Promise<Response> {
  const { timeoutMs = 5000, preferVm = false, ...rest } = options;
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const vmBase = getVmBaseUrl();
  const local = isLocalHost();

  const candidates: Array<{ url: string; isVm: boolean; waitMs: number }> = [];

  if (!local) {
    if (preferVm && vmBase && !isVmInCooldown()) {
      candidates.push({ url: `${vmBase}${normalizedPath}`, isVm: true, waitMs: 2000 });
    }
    candidates.push({ url: normalizedPath, isVm: false, waitMs: timeoutMs });
  } else {
    if (vmBase && !isVmInCooldown()) {
      candidates.push({ url: `${vmBase}${normalizedPath}`, isVm: true, waitMs: 2000 });
    }
    candidates.push({ url: normalizedPath, isVm: false, waitMs: timeoutMs });
  }

  let lastError: unknown = null;

  for (const c of candidates) {
    try {
      const res = await fetchWithTimeout(c.url, { ...rest, timeoutMs: c.waitMs });
      if (res.ok) return res;
      if (c.isVm) markVmDown();
    } catch (err) {
      lastError = err;
      if (c.isVm) markVmDown();
    }
  }

  throw lastError || new Error(`Failed to fetch ${normalizedPath}`);
}
