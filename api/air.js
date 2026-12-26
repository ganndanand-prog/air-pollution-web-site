import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db } from './_firebase.js';
import { applyWeatherToStations, fetchUlaanbaatarWeather } from './_weather.js';

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const CACHE_WRITE_COOLDOWN_MS = 5 * 60 * 1000 + 15 * 1000; // 5m15s buffer for Firestore rule cooldown
const HISTORY_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const WAQI_V2_BOUNDS_URL = 'https://api.waqi.info/v2/map/bounds/';
const WAQI_BOUNDS_URL = 'https://api.waqi.info/map/bounds/';
const UB_LATLNG = '47.80,106.70,48.00,107.10';

let inFlightAirRefresh = null;

export function getWaqiToken() {
  const raw = process.env.WAQI_TOKEN || '';
  return raw
    .trim()
    .replace(/^WAQI_TOKEN\s*=\s*/i, '')
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

function redactToken(text, token) {
  const str = String(text ?? '');
  if (!token) return str;
  const encoded = encodeURIComponent(token);
  return str.split(token).join('[REDACTED]').split(encoded).join('[REDACTED]');
}

export function getAqiMeta(aqi) {
  if (aqi <= 50) {
    return { level: 'Сайн', mode: 'clean', range: '0–50' };
  }
  if (aqi <= 100) {
    return { level: 'Дунд', mode: 'clean', range: '51–100' };
  }
  if (aqi <= 150) {
    return { level: 'Мэдрэмтгий', mode: 'smog', range: '101–150' };
  }
  if (aqi <= 200) {
    return { level: 'Муу', mode: 'smog', range: '151–200' };
  }
  if (aqi <= 300) {
    return { level: 'Маш муу', mode: 'smog', range: '201–300' };
  }
  return { level: 'Аюултай', mode: 'smog', range: '301–500' };
}

function clamp(num, min, max) {
  return Math.min(max, Math.max(min, num));
}

function toTimestampInfo(value) {
  if (!value) return { ms: 0, iso: null };
  if (typeof value.toMillis === 'function') {
    const ms = value.toMillis();
    return { ms, iso: new Date(ms).toISOString() };
  }
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? { ms, iso: new Date(ms).toISOString() } : { ms: 0, iso: null };
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { ms: value, iso: new Date(value).toISOString() };
  }
  if (typeof value.seconds === 'number') {
    const ms = value.seconds * 1000 + Math.floor((value.nanoseconds || 0) / 1e6);
    return { ms, iso: new Date(ms).toISOString() };
  }
  return { ms: 0, iso: null };
}

function formatStationName(rawName) {
  if (!rawName || typeof rawName !== 'string') {
    return { name: 'Улаанбаатар', district: 'Станц' };
  }
  const cleaned = rawName
    .replace(/,\s*Mongolia$/i, '')
    .replace(/^Ulaanbaatar,\s*/i, '')
    .replace(/\s*\([^)]*\)/g, '')
    .trim();

  const parts = cleaned
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return { name: parts[0], district: parts[1] };
  }
  return { name: parts[0] || rawName, district: 'Улаанбаатар' };
}

function computeMarkerLeft(aqi) {
  const pct = clamp(Math.round((aqi / 300) * 85 + 3), 3, 96);
  return `${pct}%`;
}

function computeMapPosition(lat, lng) {
  const topPct = clamp(Math.round(((47.965 - lat) / (47.965 - 47.865)) * 100), 10, 90);
  const leftPct = clamp(Math.round(((lng - 106.8) / (107.03 - 106.8)) * 100), 10, 90);
  return { mapTop: `${topPct}%`, mapLeft: `${leftPct}%` };
}

export function normalizeWaqiStations(rawList) {
  const stations = [];
  for (const item of rawList) {
    if (!item || item.aqi === undefined || item.aqi === null) {
      continue;
    }
    const rawAqi = String(item.aqi).trim();
    if (rawAqi === '-' || rawAqi === '') {
      continue;
    }
    const numericAqi = Number(rawAqi);
    if (!Number.isFinite(numericAqi) || numericAqi < 0) {
      continue;
    }
    const aqi = Math.round(numericAqi);
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      continue;
    }

    const meta = getAqiMeta(aqi);
    const { name, district } = formatStationName(item.station?.name);
    const { mapTop, mapLeft } = computeMapPosition(lat, lng);
    const estimatedPm25 = Math.max(4, Math.round(aqi * 0.42));
    const estimatedPm10 = Math.max(10, Math.round(aqi * 0.78));
    const numericUid = Number(item.uid);

    const station = {
      id: String(item.uid ?? `${lat.toFixed(4)}_${lng.toFixed(4)}`),
      name,
      district,
      aqi,
      level: meta.level,
      mode: meta.mode,
      range: meta.range,
      markerLeft: computeMarkerLeft(aqi),
      lat,
      lng,
      mapTop,
      mapLeft,
      pm25: estimatedPm25,
      pm10: estimatedPm10,
      temp: null,
      wind: null,
      feelsLike: null,
      humidity: null,
      weatherStation: null,
      weatherTime: null,
      time: item.station?.time || null,
    };

    if (Number.isFinite(numericUid) && numericUid > 0) {
      station.uid = numericUid;
    }

    stations.push(station);
  }
  return stations;
}

export function summarizeStations(stations) {
  if (!stations.length) {
    return {
      avgAqi: 0,
      level: 'Сайн',
      cleanest3: [],
      dirtiest3: [],
    };
  }
  const total = stations.reduce((sum, s) => sum + s.aqi, 0);
  const avgAqi = Math.round(total / stations.length);
  const { level } = getAqiMeta(avgAqi);
  const sortedAsc = [...stations].sort((a, b) => a.aqi - b.aqi);
  const cleanest3 = sortedAsc.slice(0, 3);
  const dirtiest3 = [...sortedAsc].reverse().slice(0, 3);

  return { avgAqi, level, cleanest3, dirtiest3 };
}

export async function fetchRecentHistory() {
  const cutoff = Timestamp.fromMillis(Date.now() - HISTORY_WINDOW_MS);
  const q = query(
    collection(db, 'readings'),
    where('at', '>=', cutoff),
    orderBy('at', 'asc'),
    limit(288)
  );
  const snap = await getDocs(q);

  return snap.docs.map((docSnap) => {
    const data = docSnap.data();
    const { iso } = toTimestampInfo(data.at);
    const avg = Number(data.avgAqi) || 0;
    return {
      at: iso || new Date().toISOString(),
      avgAqi: avg,
      level: data.level || getAqiMeta(avg).level,
      stationCount: Number(data.stationCount) || 0,
    };
  });
}

async function requestWaqiBounds(url, token) {
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`WAQI HTTP error: ${response.status}`);
  }

  const payload = await response.json();
  if (payload?.status !== 'ok' || !Array.isArray(payload.data)) {
    const rawDetail =
      typeof payload?.data === 'string'
        ? payload.data
        : JSON.stringify(payload?.data ?? null);
    const detail = redactToken(rawDetail, token);
    const err = new Error(
      `WAQI returned invalid status (${String(payload?.status ?? 'unknown')}): ${detail}`
    );
    err.isInvalidKey = /invalid\s*key/i.test(detail);
    throw err;
  }

  return normalizeWaqiStations(payload.data);
}

export async function fetchFromWaqi(token) {
  const cleanToken = String(token || '')
    .trim()
    .replace(/^WAQI_TOKEN\s*=\s*/i, '')
    .replace(/^["']+|["']+$/g, '')
    .trim();

  const encodedToken = encodeURIComponent(cleanToken);
  const urls = [
    `${WAQI_V2_BOUNDS_URL}?latlng=${UB_LATLNG}&networks=all&token=${encodedToken}`,
    `${WAQI_BOUNDS_URL}?latlng=${UB_LATLNG}&token=${encodedToken}`,
  ];

  let lastError = null;
  for (const url of urls) {
    try {
      const stations = await requestWaqiBounds(url, cleanToken);
      if (stations.length > 0) {
        return stations;
      }
    } catch (err) {
      lastError = err;
      if (err?.isInvalidKey) {
        throw err;
      }
    }
  }

  if (lastError) {
    throw lastError;
  }
  return [];
}

async function readCacheEntry(maxAgeMs) {
  const cacheRef = doc(db, 'cache', 'latest');
  const cacheSnap = await getDoc(cacheRef);
  if (!cacheSnap.exists()) {
    return null;
  }

  const cached = cacheSnap.data();
  const { ms: updatedAtMs, iso: updatedAtIso } = toTimestampInfo(cached?.updatedAt);
  if (!updatedAtMs) {
    return null;
  }
  if (Number.isFinite(maxAgeMs) && Date.now() - updatedAtMs >= maxAgeMs) {
    return null;
  }

  const cachedStations = Array.isArray(cached.stations) ? cached.stations : [];
  if (!cachedStations.length) {
    return null;
  }

  const computed = summarizeStations(cachedStations);
  const history = await fetchRecentHistory();

  return {
    stations: cachedStations,
    avgAqi: typeof cached.avgAqi === 'number' ? cached.avgAqi : computed.avgAqi,
    level: cached.level || computed.level,
    cleanest3: computed.cleanest3,
    dirtiest3: computed.dirtiest3,
    updatedAt: updatedAtIso,
    history,
    source: Number.isFinite(maxAgeMs) ? 'cache' : 'stale-cache',
  };
}

export async function readFreshCache() {
  return readCacheEntry(CACHE_TTL_MS);
}

function isRefreshRequested(req) {
  if (req?.query?.refresh !== undefined) {
    const val = String(Array.isArray(req.query.refresh) ? req.query.refresh[0] : req.query.refresh)
      .trim()
      .toLowerCase();
    return val === '1' || val === 'true';
  }
  if (req?.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const val = String(parsed.searchParams.get('refresh') || '')
        .trim()
        .toLowerCase();
      return val === '1' || val === 'true';
    } catch {
      return false;
    }
  }
  return false;
}

function attachWeatherMetadata(payload, weatherPayload) {
  const enrichedStations = applyWeatherToStations(payload.stations, weatherPayload);
  const summary = summarizeStations(enrichedStations);
  return {
    ...payload,
    stations: enrichedStations,
    cleanest3: summary.cleanest3,
    dirtiest3: summary.dirtiest3,
    weatherUpdatedAt: weatherPayload?.fetchedAt || null,
    weatherObservationAt: weatherPayload?.observationAt || null,
    weatherStation: weatherPayload?.primary?.name || null,
    weatherSource: weatherPayload?.source || null,
  };
}

export default async function handler(req, res) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const waqiToken = getWaqiToken();
  const forceRefresh = isRefreshRequested(req);
  const weatherPromise = fetchUlaanbaatarWeather({ forceRefresh }).catch(() => null);

  try {
    // 1. Read Firestore cache/latest; if updatedAt < 10 min ago, return it with fresh weather overlay
    const cachedResponse = await readFreshCache();
    if (cachedResponse) {
      const weatherPayload = await weatherPromise;
      res.setHeader(
        'Cache-Control',
        forceRefresh ? 'no-store' : 's-maxage=60, stale-while-revalidate=120'
      );
      res.status(200).json(attachWeatherMetadata(cachedResponse, weatherPayload));
      return;
    }

    // 2. Otherwise fetch from WAQI
    if (!waqiToken) {
      res.status(500).json({ error: 'WAQI_TOKEN тохируулагдаагүй байна.' });
      return;
    }

    const refreshPromise =
      inFlightAirRefresh ||
      (inFlightAirRefresh = fetchFromWaqi(waqiToken).finally(() => {
        inFlightAirRefresh = null;
      }));
    const [rawStations, weatherPayload] = await Promise.all([
      refreshPromise,
      weatherPromise,
    ]);
    const stations = applyWeatherToStations(rawStations.slice(0, 100), weatherPayload);
    if (!stations.length) {
      res.status(502).json({ error: 'WAQI-аас хүчинтэй станцын өгөгдөл олдсонгүй.' });
      return;
    }

    // 3. Compute per-station levels, city avg AQI, cleanest 3 & dirtiest 3
    const { avgAqi, level, cleanest3, dirtiest3 } = summarizeStations(stations);

    // 4. Save cache/latest and readings/{autoId} atomically inside a transaction
    // so concurrent requests never hit the 5-minute rule cooldown and emit PERMISSION_DENIED.
    const cacheRef = doc(db, 'cache', 'latest');
    try {
      const wrote = await runTransaction(db, async (tx) => {
        const currentSnap = await tx.get(cacheRef);
        if (currentSnap.exists()) {
          const { ms: existingMs } = toTimestampInfo(currentSnap.data()?.updatedAt);
          if (existingMs && Date.now() - existingMs < CACHE_WRITE_COOLDOWN_MS) {
            return false;
          }
        }
        tx.set(cacheRef, {
          stations,
          avgAqi,
          level,
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(collection(db, 'readings')), {
          avgAqi,
          level,
          stationCount: stations.length,
          at: serverTimestamp(),
        });
        return true;
      });
      if (!wrote) {
        const freshAfterRace = await readFreshCache();
        if (freshAfterRace) {
          res.setHeader(
            'Cache-Control',
            forceRefresh ? 'no-store' : 's-maxage=60, stale-while-revalidate=120'
          );
          res.status(200).json(attachWeatherMetadata(freshAfterRace, weatherPayload));
          return;
        }
      }
    } catch (writeErr) {
      const freshAfterRace = await readFreshCache();
      if (freshAfterRace) {
        res.setHeader(
          'Cache-Control',
          forceRefresh ? 'no-store' : 's-maxage=60, stale-while-revalidate=120'
        );
        res.status(200).json(attachWeatherMetadata(freshAfterRace, weatherPayload));
        return;
      }
      console.warn(
        'api/air cache write warning:',
        writeErr instanceof Error ? writeErr.message : 'Unknown error'
      );
    }

    let history = [];
    try {
      history = await fetchRecentHistory();
    } catch {
      history = [];
    }
    const updatedAt = new Date().toISOString();

    // 5. Return JSON
    res.setHeader(
      'Cache-Control',
      forceRefresh ? 'no-store' : 's-maxage=60, stale-while-revalidate=120'
    );
    res.status(200).json({
      stations,
      avgAqi,
      level,
      cleanest3,
      dirtiest3,
      updatedAt,
      history,
      source: 'waqi',
      weatherUpdatedAt: weatherPayload?.fetchedAt || null,
      weatherObservationAt: weatherPayload?.observationAt || null,
      weatherStation: weatherPayload?.primary?.name || null,
      weatherSource: weatherPayload?.source || null,
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Unknown error';
    const safeMsg = redactToken(rawMsg, waqiToken);
    console.error('api/air error:', safeMsg);

    if (err?.isInvalidKey) {
      res.status(502).json({
        error: 'WAQI_TOKEN хүчингүй эсвэл идэвхжээгүй байна. Токеноо шалгана уу.',
      });
      return;
    }

    try {
      const [staleCache, weatherPayload] = await Promise.all([
        readCacheEntry(Infinity),
        weatherPromise,
      ]);
      if (staleCache) {
        res.setHeader(
          'Cache-Control',
          forceRefresh ? 'no-store' : 's-maxage=30, stale-while-revalidate=60'
        );
        res.status(200).json(attachWeatherMetadata(staleCache, weatherPayload));
        return;
      }
    } catch {
      // Ignore fallback cache read failure
    }

    res.status(502).json({ error: 'Агаарын чанарын мэдээлэл татахад алдаа гарлаа.' });
  }
}
