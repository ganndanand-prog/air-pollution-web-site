import { StationData } from './airQualityData';

export type CardinalDirection = 'N' | 'E' | 'S' | 'W';

export type TrafficSeverity = 'clear' | 'moderate' | 'heavy' | 'severe';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface SpeedSegment {
  path: LatLngPoint[];
  speed: 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM';
}

export interface DirectionTarget {
  direction: CardinalDirection;
  directionLabel: string;
  directionPhrase: string;
  arrowIcon: string;
  destinationName: string;
  destinationSubtitle: string;
  destination: LatLngPoint;
  distanceKmStraight: number;
}

export interface DirectionTrafficResult extends DirectionTarget {
  status: 'idle' | 'loading' | 'ready' | 'error';
  errorMessage?: string;
  distanceMeters: number;
  durationMinutes: number;
  normalMinutes: number;
  delayMinutes: number;
  trafficRatio: number;
  severity: TrafficSeverity;
  severityLabel: string;
  path: LatLngPoint[];
  speedSegments: SpeedSegment[];
  updatedAt: string;
}

export interface CustomRouteResult {
  id: string;
  destinationName: string;
  destinationAddress?: string;
  destination: LatLngPoint;
  status: 'loading' | 'ready' | 'error';
  errorMessage?: string;
  distanceMeters: number;
  durationMinutes: number;
  normalMinutes: number;
  delayMinutes: number;
  trafficRatio: number;
  severity: TrafficSeverity;
  severityLabel: string;
  path: LatLngPoint[];
  speedSegments: SpeedSegment[];
  updatedAt: string;
}

export interface SavedDestination {
  id: string;
  name: string;
  address?: string;
  lat: number;
  lng: number;
}

export const TRAFFIC_REFRESH_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes
export const TRAFFIC_CACHE_TTL_MS = TRAFFIC_REFRESH_INTERVAL_MS;
export const DEFAULT_UB_CENTER: LatLngPoint = { lat: 47.9188, lng: 106.9176 };

export const DIRECTION_META: Record<
  CardinalDirection,
  { label: string; phrase: string; arrowIcon: string; bearing: number }
> = {
  N: { label: 'Хойд зүг', phrase: 'Хойшоо явбал', arrowIcon: 'north', bearing: 0 },
  E: { label: 'Зүүн зүг', phrase: 'Зүүн тийш явбал', arrowIcon: 'east', bearing: 90 },
  S: { label: 'Урд зүг', phrase: 'Урагшаа явбал', arrowIcon: 'south', bearing: 180 },
  W: { label: 'Баруун зүг', phrase: 'Баруун тийш явбал', arrowIcon: 'west', bearing: 270 },
};

export const SEVERITY_STYLES: Record<
  TrafficSeverity,
  {
    label: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    strokeHex: string;
  }
> = {
  clear: {
    label: 'Чөлөөтэй',
    bgClass: 'bg-aqi-good/20',
    textClass: 'text-[#1E5631]',
    borderClass: 'border-aqi-good/50',
    strokeHex: '#16A34A',
  },
  moderate: {
    label: 'Дунд зэрэг',
    bgClass: 'bg-aqi-moderate/25',
    textClass: 'text-[#6B4E00]',
    borderClass: 'border-aqi-moderate/60',
    strokeHex: '#D97706',
  },
  heavy: {
    label: 'Ачаалалтай',
    bgClass: 'bg-aqi-sensitive/25',
    textClass: 'text-[#7A3508]',
    borderClass: 'border-aqi-sensitive/60',
    strokeHex: '#EA580C',
  },
  severe: {
    label: 'Түгжрэлтэй',
    bgClass: 'bg-aqi-unhealthy/25',
    textClass: 'text-[#7F1D1D]',
    borderClass: 'border-aqi-unhealthy/60',
    strokeHex: '#DC2626',
  },
};

export function classifyTraffic(
  durationMinutes: number,
  normalMinutes: number
): { severity: TrafficSeverity; severityLabel: string; ratio: number; delayMinutes: number } {
  const safeNormal = Math.max(1, normalMinutes);
  const ratio = durationMinutes / safeNormal;
  const delayMinutes = Math.max(0, Math.round(durationMinutes - safeNormal));

  if (ratio >= 1.55 || delayMinutes >= 15) {
    return { severity: 'severe', severityLabel: SEVERITY_STYLES.severe.label, ratio, delayMinutes };
  }
  if (ratio >= 1.28 || delayMinutes >= 8) {
    return { severity: 'heavy', severityLabel: SEVERITY_STYLES.heavy.label, ratio, delayMinutes };
  }
  if (ratio >= 1.1 || delayMinutes >= 3) {
    return {
      severity: 'moderate',
      severityLabel: SEVERITY_STYLES.moderate.label,
      ratio,
      delayMinutes,
    };
  }
  return { severity: 'clear', severityLabel: SEVERITY_STYLES.clear.label, ratio, delayMinutes };
}

export function haversineKm(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

export function bearingDegrees(from: LatLngPoint, to: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const y = Math.sin(toRad(to.lng - from.lng)) * Math.cos(toRad(to.lat));
  const x =
    Math.cos(toRad(from.lat)) * Math.sin(toRad(to.lat)) -
    Math.sin(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.cos(toRad(to.lng - from.lng));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function projectCardinalPoint(
  origin: LatLngPoint,
  bearingDeg: number,
  distanceKm: number
): LatLngPoint {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const R = 6371;
  const angular = distanceKm / R;
  const brng = toRad(bearingDeg);
  const lat1 = toRad(origin.lat);
  const lon1 = toRad(origin.lng);

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(brng)
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(angular) * Math.cos(lat1),
      Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2)
    );

  return {
    lat: Number(toDeg(lat2).toFixed(5)),
    lng: Number(toDeg(lon2).toFixed(5)),
  };
}

function angularDiff(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

/**
 * Picks one destination in each cardinal direction (N, E, S, W) relative to the user's position.
 * Uses existing app station coordinates when the user is within 35 km of Ulaanbaatar; otherwise
 * projects geometric cardinal corridor points 3.5 km away from the current coordinate.
 */
export function buildDirectionTargets(
  origin: LatLngPoint,
  stations: StationData[]
): DirectionTarget[] {
  const isNearUB = haversineKm(origin, DEFAULT_UB_CENTER) <= 35;
  const directions: CardinalDirection[] = ['N', 'E', 'S', 'W'];
  const usedStationIds: Record<string, boolean> = {};

  return directions.map((dir) => {
    const meta = DIRECTION_META[dir];

    if (isNearUB && stations.length > 0) {
      let bestStation: StationData | null = null;
      let bestScore = Infinity;

      for (const s of stations) {
        if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng)) continue;
        if (usedStationIds[s.id]) continue;
        const dist = haversineKm(origin, { lat: s.lat, lng: s.lng });
        if (dist < 0.8 || dist > 20) continue;

        const brng = bearingDegrees(origin, { lat: s.lat, lng: s.lng });
        const angle = angularDiff(brng, meta.bearing);
        if (angle > 68) continue;

        // Favor closer angular alignment and sensible driving corridor length (~2-6 km)
        const distPenalty = Math.abs(dist - 4.0) * 8;
        const score = angle + distPenalty;
        if (score < bestScore) {
          bestScore = score;
          bestStation = s;
        }
      }

      if (bestStation) {
        usedStationIds[bestStation.id] = true;
        return {
          direction: dir,
          directionLabel: meta.label,
          directionPhrase: meta.phrase,
          arrowIcon: meta.arrowIcon,
          destinationName: bestStation.name,
          destinationSubtitle: bestStation.district,
          destination: { lat: bestStation.lat, lng: bestStation.lng },
          distanceKmStraight: Number(
            haversineKm(origin, { lat: bestStation.lat, lng: bestStation.lng }).toFixed(1)
          ),
        };
      }
    }

    const projected = projectCardinalPoint(origin, meta.bearing, 3.5);
    return {
      direction: dir,
      directionLabel: meta.label,
      directionPhrase: meta.phrase,
      arrowIcon: meta.arrowIcon,
      destinationName: `${meta.label} чиглэл`,
      destinationSubtitle: '3.5 км орчим',
      destination: projected,
      distanceKmStraight: 3.5,
    };
  });
}

export function formatDistanceKm(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '--';
  if (meters < 1000) return `${Math.round(meters)} м`;
  return `${(meters / 1000).toFixed(1)} км`;
}

export function formatCountdownMMSS(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function isQuotaError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null
      ? JSON.stringify(err)
      : String(err ?? '');
  const upper = msg.toUpperCase();
  return (
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('OVERQUOTAMAPERROR') ||
    upper.includes('QUOTAEXCEEDEDERROR') ||
    upper.includes('QUOTA') ||
    /\b429\b/.test(upper)
  );
}

const SAVED_DEST_KEY = 'agaar_ub_saved_destinations_v1';

export function loadSavedDestinations(): SavedDestination[] {
  try {
    const raw = localStorage.getItem(SAVED_DEST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedDestination =>
          item &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          Number.isFinite(item.lat) &&
          Number.isFinite(item.lng)
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

export function persistSavedDestinations(items: SavedDestination[]): void {
  try {
    localStorage.setItem(SAVED_DEST_KEY, JSON.stringify(items.slice(0, 8)));
  } catch {
    // Ignore storage quota errors
  }
}

const DIRECTION_CACHE_KEY = 'agaar_ub_traffic_directions_cache_v1';
const CUSTOM_ROUTE_CACHE_KEY = 'agaar_ub_traffic_custom_cache_v1';
const MAX_CUSTOM_ROUTE_CACHE_ENTRIES = 12;

export interface CachedDirectionBatch {
  cacheKey: string;
  fetchedAtMs: number;
  updatedAt: string;
  directions: DirectionTrafficResult[];
}

export interface CachedCustomRouteEntry {
  cacheKey: string;
  fetchedAtMs: number;
  route: CustomRouteResult;
}

export function loadCachedDirectionBatch(
  cacheKey: string,
  maxAgeMs: number = TRAFFIC_CACHE_TTL_MS
): CachedDirectionBatch | null {
  try {
    const raw = localStorage.getItem(DIRECTION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedDirectionBatch> | null;
    if (
      !parsed ||
      parsed.cacheKey !== cacheKey ||
      typeof parsed.fetchedAtMs !== 'number' ||
      !Number.isFinite(parsed.fetchedAtMs) ||
      typeof parsed.updatedAt !== 'string' ||
      !Array.isArray(parsed.directions) ||
      parsed.directions.length === 0
    ) {
      return null;
    }
    const age = Date.now() - parsed.fetchedAtMs;
    if (age < 0 || age >= maxAgeMs) return null;
    const hasReady = parsed.directions.some((d) => d && d.status === 'ready');
    if (!hasReady) return null;
    return parsed as CachedDirectionBatch;
  } catch {
    return null;
  }
}

export function persistCachedDirectionBatch(entry: CachedDirectionBatch): void {
  try {
    localStorage.setItem(DIRECTION_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedCustomRoute(
  cacheKey: string,
  maxAgeMs: number = TRAFFIC_CACHE_TTL_MS
): CachedCustomRouteEntry | null {
  try {
    const raw = localStorage.getItem(CUSTOM_ROUTE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const match = parsed.find(
      (item): item is CachedCustomRouteEntry =>
        item &&
        item.cacheKey === cacheKey &&
        typeof item.fetchedAtMs === 'number' &&
        Number.isFinite(item.fetchedAtMs) &&
        item.route &&
        item.route.status === 'ready'
    );
    if (!match) return null;
    const age = Date.now() - match.fetchedAtMs;
    if (age < 0 || age >= maxAgeMs) return null;
    return match;
  } catch {
    return null;
  }
}

export function persistCachedCustomRoute(entry: CachedCustomRouteEntry): void {
  try {
    const raw = localStorage.getItem(CUSTOM_ROUTE_CACHE_KEY);
    const existing: CachedCustomRouteEntry[] = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(existing) ? existing : [];
    const next = [entry, ...safeList.filter((item) => item?.cacheKey !== entry.cacheKey)].slice(
      0,
      MAX_CUSTOM_ROUTE_CACHE_ENTRIES
    );
    localStorage.setItem(CUSTOM_ROUTE_CACHE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

