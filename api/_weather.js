const WEATHER_OBS_URL = 'https://weather.gov.mn/api/get/obs/data';
const WEATHER_AWS_URL = 'https://weather.gov.mn/api/get/obs/aws';
const WEATHER_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_STALE_PTU_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_MATCH_DISTANCE_KM = 25;

let cachedWeather = null;

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function round1(value) {
  const num = toFiniteNumber(value);
  if (num === null) return null;
  return Math.round(num * 10) / 10;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseDateMs(value) {
  if (!value || typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function isFreshObservation(raw, nowMs) {
  const accessMs = parseDateMs(raw?.access_date);
  if (accessMs === null || nowMs - accessMs > MAX_STALE_PTU_MS) {
    return false;
  }
  const ptuMs = parseDateMs(raw?.ptu_date);
  // Some stations on weather.gov.mn report a current access_date while carrying a very old ptu_date.
  if (ptuMs !== null && nowMs - ptuMs > MAX_STALE_PTU_MS) {
    return false;
  }
  return true;
}

function normalizeObservation(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const temp = round1(raw.ttt);
  const lat = toFiniteNumber(raw.lat);
  const lon = toFiniteNumber(raw.lon);
  if (temp === null || lat === null || lon === null) return null;

  const windSpeed = round1(raw.wind_speed);
  const feelsLike = round1(raw.ttt_feels);
  const humidity = toFiniteNumber(raw.ff);
  const observedAt =
    typeof raw.ptu_date === 'string' && parseDateMs(raw.ptu_date) !== null
      ? raw.ptu_date
      : typeof raw.access_date === 'string' && parseDateMs(raw.access_date) !== null
      ? raw.access_date
      : null;

  return {
    sid: toFiniteNumber(raw.sid),
    name: String(raw.sum_name || raw.aimag_name || 'Улаанбаатар').trim(),
    aimag: String(raw.aimag_name || '').trim(),
    lat,
    lon,
    temp,
    wind: windSpeed,
    feelsLike,
    humidity: humidity !== null ? Math.round(humidity) : null,
    observedAt,
    accessDate: typeof raw.access_date === 'string' ? raw.access_date : null,
  };
}

async function postWeatherGovMn(url) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Origin: 'https://weather.gov.mn',
      Referer: 'https://weather.gov.mn/',
      'User-Agent': 'Mozilla/5.0',
    },
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`weather.gov.mn HTTP ${response.status}`);
  }

  return response.json();
}

export async function fetchUlaanbaatarWeather({ forceRefresh = false } = {}) {
  const nowMs = Date.now();
  if (
    !forceRefresh &&
    cachedWeather &&
    nowMs - cachedWeather.fetchedAtMs < WEATHER_CACHE_TTL_MS
  ) {
    return cachedWeather.payload;
  }

  let ubStations = [];
  let lastError = null;

  try {
    const data = await postWeatherGovMn(WEATHER_OBS_URL);
    const rows = Array.isArray(data?.obs_data) ? data.obs_data : [];
    const candidates = rows.filter(
      (row) =>
        row &&
        (row.aimag_name === 'Нийслэл' || row.sid === 292) &&
        isFreshObservation(row, nowMs)
    );
    ubStations = candidates.map(normalizeObservation).filter(Boolean);
  } catch (err) {
    lastError = err;
  }

  if (ubStations.length === 0) {
    try {
      const awsData = await postWeatherGovMn(WEATHER_AWS_URL);
      const rows = Array.isArray(awsData?.aws) ? awsData.aws : [];
      ubStations = rows.map(normalizeObservation).filter(Boolean);
    } catch (err) {
      lastError = err;
    }
  }

  if (ubStations.length === 0) {
    if (cachedWeather?.payload) {
      return cachedWeather.payload;
    }
    if (lastError) {
      console.warn(
        'weather.gov.mn fetch warning:',
        lastError instanceof Error ? lastError.message : 'Unknown error'
      );
    }
    return null;
  }

  const primary =
    ubStations.find((s) => s.sid === 292) ||
    ubStations.find((s) => /улаанбаатар/i.test(s.name)) ||
    ubStations[0];

  const payload = {
    source: 'weather.gov.mn',
    fetchedAt: new Date(nowMs).toISOString(),
    observationAt: primary.observedAt || primary.accessDate || null,
    primary,
    stations: ubStations,
  };

  cachedWeather = {
    fetchedAtMs: nowMs,
    payload,
  };

  return payload;
}

function findBestWeatherStation(lat, lng, weatherPayload) {
  if (!weatherPayload) return null;
  const { primary, stations } = weatherPayload;
  if (!Array.isArray(stations) || stations.length === 0) {
    return primary || null;
  }
  const safeLat = toFiniteNumber(lat);
  const safeLng = toFiniteNumber(lng);
  if (safeLat === null || safeLng === null) {
    return primary || stations[0];
  }

  // Prefer the central official Ulaanbaatar station (sid 292) for city-center stations
  // within ~12 km so readings match weather.gov.mn's main UB display.
  if (primary && haversineKm(safeLat, safeLng, primary.lat, primary.lon) <= 12) {
    return primary;
  }

  let nearest = primary || stations[0];
  let bestDist = Infinity;
  for (const s of stations) {
    const dist = haversineKm(safeLat, safeLng, s.lat, s.lon);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = s;
    }
  }

  if (bestDist <= MAX_MATCH_DISTANCE_KM) {
    return nearest;
  }
  return primary || nearest;
}

export function applyWeatherToStations(stations, weatherPayload) {
  if (!Array.isArray(stations)) return [];
  return stations.map((station) => {
    const match = findBestWeatherStation(station.lat, station.lng, weatherPayload);
    if (!match) {
      if (station.weatherStation) {
        return station;
      }
      return {
        ...station,
        temp: null,
        wind: null,
        feelsLike: null,
        humidity: null,
        weatherStation: null,
        weatherTime: null,
      };
    }

    return {
      ...station,
      temp: match.temp,
      wind: match.wind,
      feelsLike: match.feelsLike,
      humidity: match.humidity,
      weatherStation: match.name,
      weatherTime: match.observedAt || match.accessDate || null,
    };
  });
}
