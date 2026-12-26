import crypto from 'node:crypto';
import { collection, getDocs } from 'firebase/firestore';
import { sendNotification } from 'web-push';
import { db } from './_firebase.js';
import {
  fetchFromWaqi,
  getAqiMeta,
  getWaqiToken,
  readFreshCache,
  summarizeStations,
} from './air.js';

const ALLOWED_ENDPOINT_RE =
  /^https:\/\/(fcm\.googleapis\.com\/|web\.push\.apple\.com\/|updates\.push\.services\.mozilla\.com\/|[a-zA-Z0-9-]+\.notify\.windows\.com\/)/;

function sanitizeEnv(raw) {
  return String(raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

function getQueryParam(req, name) {
  const fromQuery = req?.query?.[name];
  if (fromQuery !== undefined) {
    return String(Array.isArray(fromQuery) ? fromQuery[0] : fromQuery);
  }
  if (req?.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      return parsed.searchParams.get(name) ?? '';
    } catch {
      return '';
    }
  }
  return '';
}

function secretsMatch(provided, expected) {
  if (!expected || !provided) {
    return false;
  }
  const a = Buffer.from(String(provided), 'utf8');
  const b = Buffer.from(String(expected), 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function resolveVapidSubject(req) {
  const candidates = [
    sanitizeEnv(process.env.APP_URL),
    sanitizeEnv(process.env.VERCEL_PROJECT_PRODUCTION_URL)
      ? `https://${sanitizeEnv(process.env.VERCEL_PROJECT_PRODUCTION_URL)}`
      : '',
    sanitizeEnv(process.env.VERCEL_URL)
      ? `https://${sanitizeEnv(process.env.VERCEL_URL)}`
      : '',
  ];

  const rawHost = req?.headers?.['x-forwarded-host'] || req?.headers?.host || '';
  const host = String(Array.isArray(rawHost) ? rawHost[0] : rawHost)
    .split(',')[0]
    .trim();
  if (host && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) {
    candidates.push(`https://${host}`);
  }

  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Try next candidate
    }
  }

  return 'https://air-pollution-web-site.vercel.app';
}

function buildAlertMessage(avgAqi, level, isTest) {
  const title = `${isTest ? 'Туршилт · ' : ''}УБ-ын агаар ${avgAqi} · ${level}`;
  let body;
  if (avgAqi > 300) {
    body =
      '«Зүгээр» гэж бүү бодоорой: амьсгал боогдож, зүрхний өвчин сэдэрч болзошгүй. Гадаа бүү гар, цонхоо хаа.';
  } else if (avgAqi > 200) {
    body =
      'Нарийн тоос цусанд нэвтэрч, зүрх, уушгинд хортой. Хүүхдээ гадаа бүү гарга. Гарах бол N95 маск заавал.';
  } else if (avgAqi > 150) {
    body =
      'Утаа уушгинд гүн орж, ханиалгуулж, толгой өвтгөнө. N95 маск зүүж, цонхоо хаагаарай.';
  } else {
    body =
      'Агаар аюултай түвшинд хүрээгүй байна. Муудвал танд шууд мэдэгдэнэ.';
  }
  return { title, body, url: '/' };
}

async function getCurrentAirSummary() {
  try {
    const cached = await readFreshCache();
    if (cached && typeof cached.avgAqi === 'number') {
      const avgAqi = Math.round(cached.avgAqi);
      const level = cached.level || getAqiMeta(avgAqi).level;
      return { avgAqi, level };
    }
  } catch {
    // Fall through to WAQI fetch
  }

  const token = getWaqiToken();
  if (!token) {
    return null;
  }

  const stations = await fetchFromWaqi(token);
  if (!stations.length) {
    return null;
  }

  const { avgAqi, level } = summarizeStations(stations);
  return { avgAqi, level };
}

function toValidPushSubscription(docData) {
  if (!docData || typeof docData !== 'object') {
    return null;
  }
  const { endpoint, p256dh, auth } = docData;
  if (
    typeof endpoint !== 'string' ||
    endpoint.length === 0 ||
    endpoint.length >= 1000 ||
    !ALLOWED_ENDPOINT_RE.test(endpoint)
  ) {
    return null;
  }
  if (typeof p256dh !== 'string' || p256dh.length === 0 || p256dh.length >= 200) {
    return null;
  }
  if (typeof auth !== 'string' || auth.length === 0 || auth.length >= 100) {
    return null;
  }
  return {
    endpoint,
    keys: {
      p256dh,
      auth,
    },
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const alertSecret = sanitizeEnv(process.env.ALERT_SECRET);
  const providedKey = getQueryParam(req, 'key');
  if (!secretsMatch(providedKey, alertSecret)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const isTest = getQueryParam(req, 'test') === '1';

  let airSummary;
  try {
    airSummary = await getCurrentAirSummary();
  } catch (err) {
    console.error('api/alert air fetch error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(502).json({ error: 'Агаарын чанарын мэдээлэл авахад алдаа гарлаа.' });
    return;
  }

  if (!airSummary) {
    res.status(502).json({ error: 'Агаарын чанарын мэдээлэл олдсонгүй.' });
    return;
  }

  const { avgAqi, level } = airSummary;

  if (!isTest && avgAqi < 151) {
    res.status(200).json({ sent: 0, failed: 0, skipped: 'AQI бага' });
    return;
  }

  const publicKey = sanitizeEnv(process.env.VAPID_PUBLIC_KEY);
  const privateKey = sanitizeEnv(process.env.VAPID_PRIVATE_KEY);
  if (!publicKey || !privateKey) {
    res.status(503).json({ error: 'VAPID түлхүүр тохируулагдаагүй байна.' });
    return;
  }

  const payload = JSON.stringify(buildAlertMessage(avgAqi, level, isTest));
  const subject = resolveVapidSubject(req);

  let subs = [];
  try {
    const snap = await getDocs(collection(db, 'pushSubs'));
    subs = snap.docs
      .map((docSnap) => toValidPushSubscription(docSnap.data()))
      .filter(Boolean);
  } catch (err) {
    console.error('api/alert firestore error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(502).json({ error: 'Бүртгэлтэй төхөөрөмжүүд уншихад алдаа гарлаа.' });
    return;
  }

  const results = await Promise.allSettled(
    subs.map((sub) =>
      sendNotification(sub, payload, {
        vapidDetails: {
          subject,
          publicKey,
          privateKey,
        },
      })
    )
  );

  let sent = 0;
  let failed = 0;
  for (const result of results) {
    if (result.status === 'fulfilled') {
      sent += 1;
    } else {
      failed += 1;
    }
  }

  res.status(200).json({ sent, failed, skipped: null });
}
