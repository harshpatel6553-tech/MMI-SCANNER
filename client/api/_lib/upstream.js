import https from 'node:https';

const NEW_VM_HOST = process.env.BACKEND_HOST || '35.188.179.225';
const NEW_VM_ORIGIN = process.env.BACKEND_URL || `https://${NEW_VM_HOST}.sslip.io`;
const LEGACY_CADDY_SNI = '35.226.242.164.sslip.io';

function requestWithSni(pathWithQuery, { method = 'GET', headers = {}, body = null, timeoutMs = 2500 } = {}) {
  return new Promise((resolve, reject) => {
    const reqHeaders = {
      Accept: 'application/json',
      Host: LEGACY_CADDY_SNI,
      ...headers,
    };

    let payload = null;
    if (body != null && method !== 'GET' && method !== 'HEAD') {
      payload = typeof body === 'string' ? body : JSON.stringify(body);
      if (!reqHeaders['Content-Type']) reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = https.request(
      {
        host: NEW_VM_HOST,
        port: 443,
        path: pathWithQuery,
        method,
        servername: LEGACY_CADDY_SNI,
        headers: reqHeaders,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode || 500,
            text,
            json() {
              return JSON.parse(text);
            },
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Upstream SNI timeout after ${timeoutMs}ms`));
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

let vmOfflineUntil = 0;

/**
 * Fetches JSON from the Express VM backend:
 * 1. Tries `https://35.188.179.225.sslip.io<path>`
 * 2. Only retries with legacy SNI if the error is specifically a TLS/SSL error (not a timeout)
 * 3. Uses a short 30s circuit breaker when VM times out so Vercel fallbacks stay fast.
 */
export async function fetchVmJson(pathWithQuery, { method = 'GET', body = null, timeoutMs = 1800 } = {}) {
  if (Date.now() < vmOfflineUntil) return null;
  const path = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;

  let isTlsError = false;
  try {
    const init = {
      method,
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    };
    if (body != null && method !== 'GET' && method !== 'HEAD') {
      init.headers['Content-Type'] = 'application/json';
      init.body = typeof body === 'string' ? body : JSON.stringify(body);
    }
    const res = await fetch(`${NEW_VM_ORIGIN}${path}`, init);
    if (res.ok) {
      return await res.json();
    }
    return null;
  } catch (err) {
    const code = String(err?.cause?.code || err?.code || '');
    const msg = String(err?.message || '');
    isTlsError = code.includes('SSL') || code.includes('TLS') || msg.includes('SSL') || msg.includes('TLS');
    if (!isTlsError) {
      vmOfflineUntil = Date.now() + 30000;
      return null;
    }
  }

  if (isTlsError) {
    try {
      const res = await requestWithSni(path, { method, body, timeoutMs });
      if (res.ok) {
        return res.json();
      }
    } catch {
      vmOfflineUntil = Date.now() + 30000;
    }
  }

  return null;
}
