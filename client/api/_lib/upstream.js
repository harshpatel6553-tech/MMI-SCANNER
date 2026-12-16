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

/**
 * Fetches JSON from the Express VM backend:
 * 1. Tries `https://136.113.191.205.sslip.io<path>`
 * 2. If Caddy on the new VM still has the previous sslip.io SNI cert, retries directly against
 *    `136.113.191.205:443` with the legacy SNI so traffic works immediately before Caddy reload.
 */
let vmOfflineUntil = 0;
const VM_OFFLINE_COOLDOWN_MS = 30000;

export async function fetchVmJson(pathWithQuery, { method = 'GET', body = null, timeoutMs = 1800 } = {}) {
  const path = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
  if (Date.now() < vmOfflineUntil) {
    return null;
  }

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
      vmOfflineUntil = 0;
      return await res.json();
    }
    if (res.status >= 500) {
      vmOfflineUntil = Date.now() + VM_OFFLINE_COOLDOWN_MS;
    }
    return null;
  } catch (err) {
    const msg = String(err?.message || err?.cause?.code || '').toLowerCase();
    isTlsError = msg.includes('cert') || msg.includes('tls') || msg.includes('ssl') || msg.includes('altnames');
    if (!isTlsError) {
      vmOfflineUntil = Date.now() + VM_OFFLINE_COOLDOWN_MS;
      return null;
    }
  }

  try {
    const res = await requestWithSni(path, { method, body, timeoutMs });
    if (res.ok) {
      vmOfflineUntil = 0;
      return res.json();
    }
  } catch {
    // VM genuinely unreachable
  }

  vmOfflineUntil = Date.now() + VM_OFFLINE_COOLDOWN_MS;
  return null;
}
