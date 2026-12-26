function sanitizeApiKey(raw) {
  return String(raw || '')
    .trim()
    .replace(/^(?:VITE_)?GOOGLE_MAPS_API_KEY\s*=\s*/i, '')
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

export function getMapsApiKey() {
  return sanitizeApiKey(
    process.env.GOOGLE_MAPS_API_KEY ||
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      ''
  );
}

function getRequestHost(req) {
  const rawHost = req?.headers?.['x-forwarded-host'] || req?.headers?.host || '';
  const first = Array.isArray(rawHost) ? rawHost[0] : String(rawHost).split(',')[0];
  return first.trim().toLowerCase();
}

function isAllowedSameOrigin(req) {
  const headers = req?.headers || {};
  const secFetchSite = String(headers['sec-fetch-site'] || '').toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const requestHost = getRequestHost(req);
  if (!requestHost) {
    return false;
  }

  const origin = headers.origin ? String(headers.origin) : '';
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === requestHost;
    } catch {
      return false;
    }
  }

  const referer = headers.referer ? String(headers.referer) : '';
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === requestHost;
    } catch {
      return false;
    }
  }

  return secFetchSite === 'same-origin';
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Origin, Referer, Sec-Fetch-Site');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!isAllowedSameOrigin(req)) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const apiKey = getMapsApiKey();
  res.status(200).json({ apiKey });
}
