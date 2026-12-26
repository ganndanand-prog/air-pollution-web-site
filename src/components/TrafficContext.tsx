import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { StationData } from '../data/airQualityData';
import {
  CardinalDirection,
  CustomRouteResult,
  DEFAULT_UB_CENTER,
  DirectionTarget,
  DirectionTrafficResult,
  LatLngPoint,
  SavedDestination,
  SpeedSegment,
  TRAFFIC_REFRESH_INTERVAL_MS,
  buildDirectionTargets,
  classifyTraffic,
  isQuotaError,
  loadCachedCustomRoute,
  loadCachedDirectionBatch,
  loadSavedDestinations,
  persistCachedCustomRoute,
  persistCachedDirectionBatch,
  persistSavedDestinations,
} from '../data/trafficTypes';

function sanitizeMapsKey(raw: string | undefined): string {
  return (raw || '').trim().replace(/^["']+|["']+$/g, '').trim();
}

export interface TrafficContextValue {
  hasApiKey: boolean;
  isMapsConfigLoading: boolean;
  mapsActivated: boolean;
  trafficActivated: boolean;
  quotaExceeded: boolean;
  origin: LatLngPoint;
  originLabel: string;
  isUsingUserLocation: boolean;
  isLocating: boolean;
  locationNotice: string | null;
  directions: DirectionTrafficResult[];
  selectedDirection: CardinalDirection | null;
  activeCustomRoute: CustomRouteResult | null;
  isRefreshing: boolean;
  lastUpdatedAt: string | null;
  nextRefreshMs: number;
  trafficError: string | null;
  showTrafficLayer: boolean;
  savedDestinations: SavedDestination[];
  activateMaps: () => void;
  activateTraffic: () => void;
  setTrafficScreenVisible: (visible: boolean) => void;
  setShowTrafficLayer: (show: boolean) => void;
  selectDirection: (dir: CardinalDirection | null) => void;
  locateUser: () => void;
  refreshTraffic: () => void;
  computeCustomDestination: (target: {
    id: string;
    name: string;
    address?: string;
    lat: number;
    lng: number;
  }) => void;
  clearCustomRoute: () => void;
  saveDestination: (dest: SavedDestination) => void;
  removeSavedDestination: (id: string) => void;
}

const TrafficContext = createContext<TrafficContextValue | null>(null);

export function useTraffic(): TrafficContextValue {
  const ctx = useContext(TrafficContext);
  if (!ctx) {
    throw new Error('useTraffic must be used inside TrafficProvider');
  }
  return ctx;
}

interface RawSpeedPath {
  path?: Array<google.maps.LatLng | google.maps.LatLngLiteral | google.maps.LatLngAltitudeLiteral>;
  speed?: string;
}

interface RawRouteResult {
  distanceMeters?: number | null;
  durationMillis?: number | null;
  staticDurationMillis?: number | null;
  path?: Array<google.maps.LatLng | google.maps.LatLngLiteral>;
  speedPaths?: RawSpeedPath[] | null;
}

function toLatLngPoint(
  pt: google.maps.LatLng | google.maps.LatLngLiteral | google.maps.LatLngAltitudeLiteral
): LatLngPoint | null {
  if (!pt) return null;
  if (typeof (pt as google.maps.LatLng).lat === 'function') {
    const ll = pt as google.maps.LatLng;
    return { lat: ll.lat(), lng: ll.lng() };
  }
  const lit = pt as google.maps.LatLngLiteral;
  if (typeof lit.lat === 'number' && typeof lit.lng === 'number') {
    return { lat: lit.lat, lng: lit.lng };
  }
  return null;
}

function normalizePath(
  pts?: Array<google.maps.LatLng | google.maps.LatLngLiteral | google.maps.LatLngAltitudeLiteral> | null
): LatLngPoint[] {
  if (!Array.isArray(pts)) return [];
  const out: LatLngPoint[] = [];
  for (const pt of pts) {
    const converted = toLatLngPoint(pt);
    if (converted) out.push(converted);
  }
  return out;
}

function normalizeSpeedSegments(raw?: RawSpeedPath[] | null): SpeedSegment[] {
  if (!Array.isArray(raw)) return [];
  const out: SpeedSegment[] = [];
  for (const seg of raw) {
    const path = normalizePath(seg?.path);
    if (path.length < 2) continue;
    const speed =
      seg?.speed === 'TRAFFIC_JAM'
        ? 'TRAFFIC_JAM'
        : seg?.speed === 'SLOW'
        ? 'SLOW'
        : 'NORMAL';
    out.push({ path, speed });
  }
  return out;
}

function dispatchQuotaEvent() {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
}

function makeIdleDirection(
  target: DirectionTarget,
  status: 'idle' | 'loading' | 'error' = 'idle'
): DirectionTrafficResult {
  return {
    ...target,
    status,
    distanceMeters: 0,
    durationMinutes: 0,
    normalMinutes: 0,
    delayMinutes: 0,
    trafficRatio: 1,
    severity: 'clear',
    severityLabel: 'Тооцож байна',
    path: [],
    speedSegments: [],
    updatedAt: '',
  };
}

interface InnerProps {
  stations: StationData[];
  stationsReady: boolean;
  hasApiKey: boolean;
  isMapsConfigLoading: boolean;
  mapsActivated: boolean;
  activateMaps: () => void;
  routesLib: google.maps.RoutesLibrary | null;
  children: React.ReactNode;
}

const TrafficStateManager: React.FC<InnerProps> = ({
  stations,
  stationsReady,
  hasApiKey,
  isMapsConfigLoading,
  mapsActivated,
  activateMaps,
  routesLib,
  children,
}) => {

  const [origin, setOrigin] = useState<LatLngPoint>(DEFAULT_UB_CENTER);
  const [originLabel, setOriginLabel] = useState<string>('Сүхбаатарын талбай (үндсэн)');
  const [isUsingUserLocation, setIsUsingUserLocation] = useState<boolean>(false);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const [trafficActivated, setTrafficActivated] = useState<boolean>(false);
  const [isTrafficVisible, setIsTrafficVisible] = useState<boolean>(false);
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);
  const quotaBlockedRef = useRef<boolean>(false);
  const configBlockedRef = useRef<boolean>(false);

  const [showTrafficLayer, setShowTrafficLayer] = useState<boolean>(true);
  const [selectedDirection, setSelectedDirection] = useState<CardinalDirection | null>('N');
  const [activeCustomRoute, setActiveCustomRoute] = useState<CustomRouteResult | null>(null);
  const [savedDestinations, setSavedDestinations] = useState<SavedDestination[]>(() =>
    loadSavedDestinations()
  );

  const [refreshNonce, setRefreshNonce] = useState<number>(0);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [trafficError, setTrafficError] = useState<string | null>(null);
  const [nextRefreshAt, setNextRefreshAt] = useState<number>(
    () => Date.now() + TRAFFIC_REFRESH_INTERVAL_MS
  );
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  const targets = useMemo(() => buildDirectionTargets(origin, stations), [origin, stations]);
  const [directions, setDirections] = useState<DirectionTrafficResult[]>(() =>
    targets.map((t) => makeIdleDirection(t, 'idle'))
  );

  // Deduplication refs (never reset in unmount cleanup for StrictMode safety)
  const lastFetchedBatchKeyRef = useRef<string | null>(null);
  const inFlightBatchRef = useRef<{
    key: string;
    promise: Promise<DirectionTrafficResult[]>;
  } | null>(null);
  const targetsRef = useRef<DirectionTarget[]>(targets);
  useEffect(() => {
    targetsRef.current = targets;
  });

  const lastCustomKeyRef = useRef<string | null>(null);
  const customRequestIdRef = useRef<number>(0);
  const bypassCacheRef = useRef<boolean>(false);

  // Listen for global quota exhaustion and config error events so automatic requests halt immediately
  useEffect(() => {
    const handleGlobalQuota = () => {
      quotaBlockedRef.current = true;
      setQuotaExceeded(true);
      setIsRefreshing(false);
    };
    const handleGlobalConfigError = () => {
      configBlockedRef.current = true;
      setIsRefreshing(false);
    };
    window.addEventListener('gmp-quota-exceeded', handleGlobalQuota);
    window.addEventListener('gmp-config-error', handleGlobalConfigError);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleGlobalQuota);
      window.removeEventListener('gmp-config-error', handleGlobalConfigError);
    };
  }, []);

  const activateTraffic = useCallback(() => {
    activateMaps();
    setTrafficActivated(true);
  }, [activateMaps]);

  const setTrafficScreenVisible = useCallback((visible: boolean) => {
    setIsTrafficVisible(visible);
    if (visible) {
      setNextRefreshAt((prev) =>
        prev < Date.now() ? Date.now() + TRAFFIC_REFRESH_INTERVAL_MS : prev
      );
    }
  }, []);

  // Tick countdown timer only when Traffic screen is actively visible and not quota-blocked
  useEffect(() => {
    if (!trafficActivated || !isTrafficVisible || quotaExceeded) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        const current = Date.now();
        setNowTs(current);
        if (current >= nextRefreshAt && !quotaBlockedRef.current && !configBlockedRef.current) {
          bypassCacheRef.current = true;
          setNextRefreshAt(current + TRAFFIC_REFRESH_INTERVAL_MS);
          setRefreshNonce((prev) => prev + 1);
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [trafficActivated, isTrafficVisible, quotaExceeded, nextRefreshAt]);

  // Round to 3 decimals (~110m) so minor GPS jitter doesn't re-trigger 4 Routes API calls
  const originKey = `${origin.lat.toFixed(3)},${origin.lng.toFixed(3)}`;
  const targetCoordsKey = targets
    .map((t) => `${t.direction}:${t.destination.lat.toFixed(3)},${t.destination.lng.toFixed(3)}`)
    .join('|');
  const routeCacheKey = `${originKey}::${targetCoordsKey}`;
  const batchKey = `${routeCacheKey}::r${refreshNonce}`;

  const locateUser = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocationNotice('Таны хөтөч байршил тодорхойлохыг дэмжихгүй байна.');
      return;
    }

    setIsLocating(true);
    setLocationNotice(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(5));
        const lng = Number(position.coords.longitude.toFixed(5));
        setOrigin({ lat, lng });
        setOriginLabel(`Таны одоогийн байршил (${lat.toFixed(3)}, ${lng.toFixed(3)})`);
        setIsUsingUserLocation(true);
        setIsLocating(false);
        setLocationNotice('Таны байршлыг ашиглан чиглэлүүдийг шинэчилж байна.');
        setNextRefreshAt(Date.now() + TRAFFIC_REFRESH_INTERVAL_MS);
      },
      (geoError) => {
        setIsLocating(false);
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setLocationNotice(
            'Байршлын зөвшөөрөл хаалттай тул Сүхбаатарын талбайгаар тооцож байна.'
          );
        } else {
          setLocationNotice('Байршил олдсонгүй. Үндсэн цэгээс тооцож байна.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 60000,
      }
    );
  }, []);

  // Attempt silent geolocation check if permission is already granted
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('permissions' in navigator)) return;
    let active = true;
    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((status) => {
        if (!active || status.state !== 'granted') return;
        navigator.geolocation.getCurrentPosition(
          (position) => {
            if (!active) return;
            const lat = Number(position.coords.latitude.toFixed(5));
            const lng = Number(position.coords.longitude.toFixed(5));
            setOrigin({ lat, lng });
            setOriginLabel(`Таны одоогийн байршил (${lat.toFixed(3)}, ${lng.toFixed(3)})`);
            setIsUsingUserLocation(true);
          },
          () => {
            // Keep default center silently
          },
          { enableHighAccuracy: false, timeout: 6000, maximumAge: 120000 }
        );
      })
      .catch(() => {
        // Permissions API unsupported
      });
    return () => {
      active = false;
    };
  }, []);

  // Hydrate cached 4-direction results immediately when available so we avoid calling Routes API
  useEffect(() => {
    if (!stationsReady || bypassCacheRef.current) return;
    const cached = loadCachedDirectionBatch(routeCacheKey);
    if (!cached) return;
    setDirections(cached.directions);
    setLastUpdatedAt(cached.updatedAt);
    setNextRefreshAt(cached.fetchedAtMs + TRAFFIC_REFRESH_INTERVAL_MS);
    setTrafficError(null);
  }, [stationsReady, routeCacheKey]);

  // Fetch 4 cardinal corridors lazily (only when Traffic screen is opened & stations are ready)
  // and sequentially so a quota error stops the remaining calls immediately.
  useEffect(() => {
    if (!trafficActivated || !stationsReady || !hasApiKey || !routesLib) return;
    if (quotaBlockedRef.current || configBlockedRef.current) return;
    if (lastFetchedBatchKeyRef.current === batchKey) return;

    if (!bypassCacheRef.current) {
      const cached = loadCachedDirectionBatch(routeCacheKey);
      if (cached) {
        lastFetchedBatchKeyRef.current = batchKey;
        setDirections(cached.directions);
        setLastUpdatedAt(cached.updatedAt);
        setNextRefreshAt(cached.fetchedAtMs + TRAFFIC_REFRESH_INTERVAL_MS);
        setTrafficError(null);
        setIsRefreshing(false);
        return;
      }
    }
    bypassCacheRef.current = false;

    let cancelled = false;
    const currentTargets = targetsRef.current;

    const computeSingleDirection = async (
      target: DirectionTarget
    ): Promise<DirectionTrafficResult> => {
      try {
        const request: google.maps.routes.ComputeRoutesRequest = {
          origin: { lat: origin.lat, lng: origin.lng },
          destination: { lat: target.destination.lat, lng: target.destination.lng },
          travelMode: 'DRIVING',
          routingPreference: 'TRAFFIC_AWARE',
          extraComputations: ['TRAFFIC_ON_POLYLINE'],
          fields: [
            'path',
            'speedPaths',
            'distanceMeters',
            'durationMillis',
            'staticDurationMillis',
          ],
        };

        const response = await routesLib.Route.computeRoutes(request);
        const rawRoute = response?.routes?.[0] as unknown as RawRouteResult | undefined;

        if (!rawRoute) {
          return {
            ...makeIdleDirection(target, 'error'),
            errorMessage: 'Чиглэл олдсонгүй.',
          };
        }

        const distanceMeters = typeof rawRoute.distanceMeters === 'number' ? rawRoute.distanceMeters : 0;
        const durationMillis = typeof rawRoute.durationMillis === 'number' ? rawRoute.durationMillis : 0;
        const staticMillis =
          typeof rawRoute.staticDurationMillis === 'number' && rawRoute.staticDurationMillis > 0
            ? rawRoute.staticDurationMillis
            : durationMillis;

        const durationMinutes = Math.max(1, Math.round(durationMillis / 60000));
        const normalMinutes = Math.max(1, Math.round(staticMillis / 60000));
        const classified = classifyTraffic(durationMinutes, normalMinutes);

        return {
          ...target,
          status: 'ready',
          distanceMeters,
          durationMinutes,
          normalMinutes,
          delayMinutes: classified.delayMinutes,
          trafficRatio: classified.ratio,
          severity: classified.severity,
          severityLabel: classified.severityLabel,
          path: normalizePath(rawRoute.path),
          speedSegments: normalizeSpeedSegments(rawRoute.speedPaths),
          updatedAt: new Date().toISOString(),
        };
      } catch (err: unknown) {
        const quotaHit = isQuotaError(err);
        if (quotaHit) {
          quotaBlockedRef.current = true;
          setQuotaExceeded(true);
          dispatchQuotaEvent();
        }
        return {
          ...makeIdleDirection(target, 'error'),
          errorMessage: quotaHit
            ? 'Google Maps өдрийн хязгаарт хүрсэн байна.'
            : 'Замын мэдээлэл авахад алдаа гарлаа.',
        };
      }
    };

    const runBatchSequentially = async (): Promise<DirectionTrafficResult[]> => {
      const results: DirectionTrafficResult[] = [];
      let stoppedAfterError: string | null = null;
      for (const target of currentTargets) {
        if (quotaBlockedRef.current) {
          results.push({
            ...makeIdleDirection(target, 'error'),
            errorMessage: 'Google Maps өдрийн хязгаарт хүрсэн байна.',
          });
          continue;
        }
        if (stoppedAfterError) {
          results.push({
            ...makeIdleDirection(target, 'error'),
            errorMessage: stoppedAfterError,
          });
          continue;
        }
        const result = await computeSingleDirection(target);
        results.push(result);
        if (result.status === 'error') {
          stoppedAfterError = result.errorMessage || 'Замын мэдээлэл авахад алдаа гарлаа.';
        }
      }
      return results;
    };

    let activePromise: Promise<DirectionTrafficResult[]>;
    if (inFlightBatchRef.current?.key === batchKey) {
      activePromise = inFlightBatchRef.current.promise;
    } else {
      setIsRefreshing(true);
      setTrafficError(null);
      setDirections((prev) =>
        currentTargets.map((t) => {
          const existing = prev.find((p) => p.direction === t.direction);
          return existing && existing.status === 'ready'
            ? { ...existing, status: 'loading' }
            : makeIdleDirection(t, 'loading');
        })
      );

      activePromise = runBatchSequentially();
      inFlightBatchRef.current = { key: batchKey, promise: activePromise };
    }

    activePromise
      .then((results) => {
        if (cancelled) return;
        if (inFlightBatchRef.current?.key === batchKey) {
          inFlightBatchRef.current = null;
        }
        lastFetchedBatchKeyRef.current = batchKey;
        setDirections(results);
        setIsRefreshing(false);
        const hasAnySuccess = results.some((r) => r.status === 'ready');
        if (hasAnySuccess) {
          const nowMs = Date.now();
          const updatedIso = new Date(nowMs).toISOString();
          setLastUpdatedAt(updatedIso);
          setNextRefreshAt(nowMs + TRAFFIC_REFRESH_INTERVAL_MS);
          setTrafficError(null);
          persistCachedDirectionBatch({
            cacheKey: routeCacheKey,
            fetchedAtMs: nowMs,
            updatedAt: updatedIso,
            directions: results,
          });
        } else {
          const firstErr = results.find((r) => r.errorMessage)?.errorMessage;
          setTrafficError(
            firstErr || 'Google Maps замын хөдөлгөөний мэдээлэл татахад алдаа гарлаа.'
          );
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightBatchRef.current?.key === batchKey) {
          inFlightBatchRef.current = null;
        }
        lastFetchedBatchKeyRef.current = batchKey;
        setIsRefreshing(false);
        if (isQuotaError(err)) {
          quotaBlockedRef.current = true;
          setQuotaExceeded(true);
          dispatchQuotaEvent();
        }
        setTrafficError('Google Maps замын мэдээллийг шинэчлэхэд алдаа гарлаа.');
      });

    return () => {
      cancelled = true;
    };
  }, [trafficActivated, stationsReady, hasApiKey, routesLib, batchKey, routeCacheKey, origin.lat, origin.lng]);

  const refreshTraffic = useCallback(() => {
    quotaBlockedRef.current = false;
    configBlockedRef.current = false;
    bypassCacheRef.current = true;
    setQuotaExceeded(false);
    lastFetchedBatchKeyRef.current = null;
    lastCustomKeyRef.current = null;
    setTrafficActivated(true);
    setNextRefreshAt(Date.now() + TRAFFIC_REFRESH_INTERVAL_MS);
    setRefreshNonce((prev) => prev + 1);
  }, []);

  const computeCustomDestination = useCallback(
    async (target: {
      id: string;
      name: string;
      address?: string;
      lat: number;
      lng: number;
    }) => {
      const requestKey = `${origin.lat.toFixed(3)},${origin.lng.toFixed(3)}->${target.lat.toFixed(3)},${target.lng.toFixed(3)}`;
      if (
        lastCustomKeyRef.current === requestKey &&
        (activeCustomRoute?.status === 'ready' || activeCustomRoute?.status === 'loading')
      ) {
        setSelectedDirection(null);
        return;
      }

      setSelectedDirection(null);

      // Serve fresh cached custom route within 30 minutes without calling Routes API
      const cachedCustom = loadCachedCustomRoute(requestKey);
      if (cachedCustom) {
        lastCustomKeyRef.current = requestKey;
        setActiveCustomRoute({
          ...cachedCustom.route,
          id: target.id,
          destinationName: target.name,
          destinationAddress: target.address,
        });
        return;
      }

      if (quotaBlockedRef.current) {
        setActiveCustomRoute({
          id: target.id,
          destinationName: target.name,
          destinationAddress: target.address,
          destination: { lat: target.lat, lng: target.lng },
          status: 'error',
          errorMessage: 'Google Maps өдрийн хязгаарт хүрсэн тул түр зогслоо.',
          distanceMeters: 0,
          durationMinutes: 0,
          normalMinutes: 0,
          delayMinutes: 0,
          trafficRatio: 1,
          severity: 'clear',
          severityLabel: 'Хязгаарт хүрсэн',
          path: [],
          speedSegments: [],
          updatedAt: new Date().toISOString(),
        });
        return;
      }

      if (!routesLib) {
        setActiveCustomRoute({
          id: target.id,
          destinationName: target.name,
          destinationAddress: target.address,
          destination: { lat: target.lat, lng: target.lng },
          status: 'error',
          errorMessage: 'Google Maps ачаалагдаж байна. Түр хүлээгээд дахин дарна уу.',
          distanceMeters: 0,
          durationMinutes: 0,
          normalMinutes: 0,
          delayMinutes: 0,
          trafficRatio: 1,
          severity: 'clear',
          severityLabel: 'Хүлээгдэж буй',
          path: [],
          speedSegments: [],
          updatedAt: new Date().toISOString(),
        });
        return;
      }

      const requestId = ++customRequestIdRef.current;
      lastCustomKeyRef.current = requestKey;

      setActiveCustomRoute({
        id: target.id,
        destinationName: target.name,
        destinationAddress: target.address,
        destination: { lat: target.lat, lng: target.lng },
        status: 'loading',
        distanceMeters: 0,
        durationMinutes: 0,
        normalMinutes: 0,
        delayMinutes: 0,
        trafficRatio: 1,
        severity: 'clear',
        severityLabel: 'Тооцож байна',
        path: [],
        speedSegments: [],
        updatedAt: new Date().toISOString(),
      });

      try {
        const request: google.maps.routes.ComputeRoutesRequest = {
          origin: { lat: origin.lat, lng: origin.lng },
          destination: { lat: target.lat, lng: target.lng },
          travelMode: 'DRIVING',
          routingPreference: 'TRAFFIC_AWARE',
          extraComputations: ['TRAFFIC_ON_POLYLINE'],
          fields: [
            'path',
            'speedPaths',
            'distanceMeters',
            'durationMillis',
            'staticDurationMillis',
          ],
        };

        const response = await routesLib.Route.computeRoutes(request);
        if (requestId !== customRequestIdRef.current) return;

        const rawRoute = response?.routes?.[0] as unknown as RawRouteResult | undefined;
        if (!rawRoute) {
          setActiveCustomRoute((prev) =>
            prev
              ? { ...prev, status: 'error', errorMessage: 'Очих зам олдсонгүй.' }
              : null
          );
          return;
        }

        const distanceMeters = typeof rawRoute.distanceMeters === 'number' ? rawRoute.distanceMeters : 0;
        const durationMillis = typeof rawRoute.durationMillis === 'number' ? rawRoute.durationMillis : 0;
        const staticMillis =
          typeof rawRoute.staticDurationMillis === 'number' && rawRoute.staticDurationMillis > 0
            ? rawRoute.staticDurationMillis
            : durationMillis;

        const durationMinutes = Math.max(1, Math.round(durationMillis / 60000));
        const normalMinutes = Math.max(1, Math.round(staticMillis / 60000));
        const classified = classifyTraffic(durationMinutes, normalMinutes);

        const nextCustomRoute: CustomRouteResult = {
          id: target.id,
          destinationName: target.name,
          destinationAddress: target.address,
          destination: { lat: target.lat, lng: target.lng },
          status: 'ready',
          distanceMeters,
          durationMinutes,
          normalMinutes,
          delayMinutes: classified.delayMinutes,
          trafficRatio: classified.ratio,
          severity: classified.severity,
          severityLabel: classified.severityLabel,
          path: normalizePath(rawRoute.path),
          speedSegments: normalizeSpeedSegments(rawRoute.speedPaths),
          updatedAt: new Date().toISOString(),
        };
        setActiveCustomRoute(nextCustomRoute);
        persistCachedCustomRoute({
          cacheKey: requestKey,
          fetchedAtMs: Date.now(),
          route: nextCustomRoute,
        });
      } catch (err: unknown) {
        if (requestId !== customRequestIdRef.current) return;
        const quotaHit = isQuotaError(err);
        if (quotaHit) {
          quotaBlockedRef.current = true;
          setQuotaExceeded(true);
          dispatchQuotaEvent();
        }
        setActiveCustomRoute((prev) =>
          prev
            ? {
                ...prev,
                status: 'error',
                errorMessage: quotaHit
                  ? 'Google Maps өдрийн хязгаарт хүрсэн байна.'
                  : 'Замын хугацааг тооцоход алдаа гарлаа.',
              }
            : null
        );
      }
    },
    [routesLib, origin.lat, origin.lng, activeCustomRoute?.status]
  );

  const clearCustomRoute = useCallback(() => {
    setActiveCustomRoute(null);
    lastCustomKeyRef.current = null;
  }, []);

  const selectDirection = useCallback((dir: CardinalDirection | null) => {
    setSelectedDirection(dir);
    if (dir !== null) {
      setActiveCustomRoute(null);
    }
  }, []);

  const saveDestination = useCallback((dest: SavedDestination) => {
    setSavedDestinations((prev) => {
      const next = [dest, ...prev.filter((d) => d.id !== dest.id)].slice(0, 8);
      persistSavedDestinations(next);
      return next;
    });
  }, []);

  const removeSavedDestination = useCallback((id: string) => {
    setSavedDestinations((prev) => {
      const next = prev.filter((d) => d.id !== id);
      persistSavedDestinations(next);
      return next;
    });
  }, []);

  const value = useMemo<TrafficContextValue>(
    () => ({
      hasApiKey,
      isMapsConfigLoading,
      mapsActivated,
      trafficActivated,
      quotaExceeded,
      origin,
      originLabel,
      isUsingUserLocation,
      isLocating,
      locationNotice,
      directions,
      selectedDirection,
      activeCustomRoute,
      isRefreshing,
      lastUpdatedAt,
      nextRefreshMs: Math.max(0, nextRefreshAt - nowTs),
      trafficError,
      showTrafficLayer,
      savedDestinations,
      activateMaps,
      activateTraffic,
      setTrafficScreenVisible,
      setShowTrafficLayer,
      selectDirection,
      locateUser,
      refreshTraffic,
      computeCustomDestination,
      clearCustomRoute,
      saveDestination,
      removeSavedDestination,
    }),
    [
      hasApiKey,
      isMapsConfigLoading,
      mapsActivated,
      trafficActivated,
      quotaExceeded,
      origin,
      originLabel,
      isUsingUserLocation,
      isLocating,
      locationNotice,
      directions,
      selectedDirection,
      activeCustomRoute,
      isRefreshing,
      lastUpdatedAt,
      nextRefreshAt,
      nowTs,
      trafficError,
      showTrafficLayer,
      savedDestinations,
      activateMaps,
      activateTraffic,
      setTrafficScreenVisible,
      selectDirection,
      locateUser,
      refreshTraffic,
      computeCustomDestination,
      clearCustomRoute,
      saveDestination,
      removeSavedDestination,
    ]
  );

  return <TrafficContext.Provider value={value}>{children}</TrafficContext.Provider>;
};

const TrafficWithMapsProvider: React.FC<{
  stations: StationData[];
  stationsReady: boolean;
  mapsActivated: boolean;
  activateMaps: () => void;
  children: React.ReactNode;
}> = ({ stations, stationsReady, mapsActivated, activateMaps, children }) => {
  const routesLib = useMapsLibrary('routes');
  return (
    <TrafficStateManager
      stations={stations}
      stationsReady={stationsReady}
      hasApiKey={true}
      isMapsConfigLoading={false}
      mapsActivated={mapsActivated}
      activateMaps={activateMaps}
      routesLib={routesLib}
    >
      {children}
    </TrafficStateManager>
  );
};

const MAPS_LIBRARIES: ('routes' | 'places' | 'marker')[] = ['routes', 'places', 'marker'];

export const TrafficProvider: React.FC<{
  stations: StationData[];
  stationsReady?: boolean;
  children: React.ReactNode;
}> = ({ stations, stationsReady = true, children }) => {
  const [mapsActivated, setMapsActivated] = useState<boolean>(false);
  const [mapsApiKey, setMapsApiKey] = useState<string>('');
  const [isMapsConfigLoading, setIsMapsConfigLoading] = useState<boolean>(true);
  const configFetchedRef = useRef<boolean>(false);

  const activateMaps = useCallback(() => {
    setMapsActivated(true);
  }, []);

  useEffect(() => {
    if (!mapsActivated || configFetchedRef.current) return;
    configFetchedRef.current = true;
    const controller = new AbortController();
    fetch('/api/maps-config', {
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'same-origin',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { apiKey?: unknown } | null) => {
        if (!payload || typeof payload.apiKey !== 'string') return;
        const cleaned = sanitizeMapsKey(payload.apiKey);
        if (cleaned) {
          setMapsApiKey(cleaned);
        }
      })
      .catch(() => {
        // Ignore network/abort errors; fallback map remains active
      })
      .finally(() => {
        setIsMapsConfigLoading(false);
      });
    return () => controller.abort();
  }, [mapsActivated]);

  if (!mapsActivated || !mapsApiKey) {
    return (
      <TrafficStateManager
        stations={stations}
        stationsReady={stationsReady}
        hasApiKey={false}
        isMapsConfigLoading={mapsActivated ? isMapsConfigLoading : true}
        mapsActivated={mapsActivated}
        activateMaps={activateMaps}
        routesLib={null}
      >
        {children}
      </TrafficStateManager>
    );
  }

  return (
    <APIProvider
      apiKey={mapsApiKey}
      language="mn"
      region="MN"
      libraries={MAPS_LIBRARIES}
    >
      <TrafficWithMapsProvider
        stations={stations}
        stationsReady={stationsReady}
        mapsActivated={mapsActivated}
        activateMaps={activateMaps}
      >
        {children}
      </TrafficWithMapsProvider>
    </APIProvider>
  );
};
