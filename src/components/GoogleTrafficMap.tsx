import React, { useEffect, useRef } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { StationData, getAqiVisualTokens } from '../data/airQualityData';
import {
  LatLngPoint,
  SEVERITY_STYLES,
  SpeedSegment,
  TrafficSeverity,
} from '../data/trafficTypes';

export interface ActiveRouteOverlay {
  destinationName: string;
  destination: LatLngPoint;
  path: LatLngPoint[];
  speedSegments: SpeedSegment[];
  severity: TrafficSeverity;
  durationMinutes: number;
}

interface GoogleTrafficMapProps {
  center: LatLngPoint;
  zoom?: number;
  stations?: StationData[];
  selectedStationId?: string;
  onSelectStation?: (station: StationData) => void;
  userLocation?: LatLngPoint | null;
  showTrafficLayer?: boolean;
  activeRoute?: ActiveRouteOverlay | null;
  compactMarkers?: boolean;
  heightClass?: string;
}

const TrafficLayerController: React.FC<{ enabled: boolean }> = ({ enabled }) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const layerRef = useRef<google.maps.TrafficLayer | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;
    if (!layerRef.current) {
      layerRef.current = new mapsLib.TrafficLayer();
    }
    layerRef.current.setMap(enabled ? map : null);
    return () => {
      layerRef.current?.setMap(null);
    };
  }, [map, mapsLib, enabled]);

  return null;
};

const RoutePolylineController: React.FC<{
  route?: ActiveRouteOverlay | null;
  origin?: LatLngPoint | null;
}> = ({ route, origin }) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  const routeKey = route
    ? `${route.destination.lat.toFixed(4)},${route.destination.lng.toFixed(4)}:${route.path.length}:${route.speedSegments.length}:${route.severity}`
    : '';

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!map || !mapsLib || !route) return;

    const created: google.maps.Polyline[] = [];

    if (route.speedSegments.length > 0) {
      // Base subtle casing so traffic-colored segments stand out clearly on the map
      if (route.path.length >= 2) {
        const casing = new mapsLib.Polyline({
          path: route.path,
          strokeColor: '#FFFFFF',
          strokeOpacity: 0.9,
          strokeWeight: 9,
          zIndex: 10,
          map,
        });
        created.push(casing);
      }

      for (const seg of route.speedSegments) {
        const color =
          seg.speed === 'TRAFFIC_JAM'
            ? '#DC2626'
            : seg.speed === 'SLOW'
            ? '#D97706'
            : '#16A34A';
        const line = new mapsLib.Polyline({
          path: seg.path,
          strokeColor: color,
          strokeOpacity: 0.95,
          strokeWeight: 5.5,
          zIndex: 12,
          map,
        });
        created.push(line);
      }
    } else if (route.path.length >= 2) {
      const casing = new mapsLib.Polyline({
        path: route.path,
        strokeColor: '#FFFFFF',
        strokeOpacity: 0.9,
        strokeWeight: 9,
        zIndex: 10,
        map,
      });
      const line = new mapsLib.Polyline({
        path: route.path,
        strokeColor: SEVERITY_STYLES[route.severity].strokeHex,
        strokeOpacity: 0.95,
        strokeWeight: 5.5,
        zIndex: 12,
        map,
      });
      created.push(casing, line);
    }

    polylinesRef.current = created;

    if (coreLib && route.path.length >= 2) {
      const bounds = new coreLib.LatLngBounds();
      for (const pt of route.path) {
        bounds.extend(pt);
      }
      if (origin) bounds.extend(origin);
      bounds.extend(route.destination);
      map.fitBounds(bounds, { top: 44, right: 44, bottom: 44, left: 44 });
    }

    return () => {
      created.forEach((p) => p.setMap(null));
      if (polylinesRef.current === created) {
        polylinesRef.current = [];
      }
    };
  }, [map, mapsLib, coreLib, routeKey, origin?.lat, origin?.lng]);

  return null;
};

const CameraFocusController: React.FC<{
  center: LatLngPoint;
  shouldRecenter: boolean;
}> = ({ center, shouldRecenter }) => {
  const map = useMap();
  const prevCenterKey = useRef<string>('');

  useEffect(() => {
    if (!map || !shouldRecenter) return;
    const key = `${center.lat.toFixed(4)},${center.lng.toFixed(4)}`;
    if (prevCenterKey.current === key) return;
    prevCenterKey.current = key;
    map.panTo(center);
  }, [map, shouldRecenter, center.lat, center.lng]);

  return null;
};

export const GoogleTrafficMap: React.FC<GoogleTrafficMapProps> = ({
  center,
  zoom = 12,
  stations = [],
  selectedStationId,
  onSelectStation,
  userLocation,
  showTrafficLayer = true,
  activeRoute = null,
  compactMarkers = false,
  heightClass = 'h-80',
}) => {
  const visualSize = compactMarkers ? 'w-7 h-7 text-[11px]' : 'w-8 h-8 text-[12px]';

  return (
    <div
      className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-light-outline-variant bg-[#EAEFF4]`}
    >
      <div className="absolute inset-0">
        <GoogleMap
          defaultCenter={center}
          defaultZoom={zoom}
          mapId="DEMO_MAP_ID"
          gestureHandling="greedy"
          disableDefaultUI={false}
          streetViewControl={false}
          mapTypeControl={false}
          fullscreenControl={true}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          className="w-full h-full"
          style={{ width: '100%', height: '100%' }}
        >
        <TrafficLayerController enabled={showTrafficLayer} />
        <RoutePolylineController route={activeRoute} origin={userLocation ?? center} />
        <CameraFocusController center={center} shouldRecenter={!activeRoute} />

        {/* Current Location Marker */}
        {userLocation && (
          <AdvancedMarker position={userLocation} title="Таны одоогийн байршил" zIndex={40}>
            <div className="relative flex items-center justify-center">
              <span className="w-7 h-7 rounded-full bg-light-primary/20 border border-light-primary/40" />
              <span className="absolute w-3.5 h-3.5 rounded-full bg-light-primary border-2 border-white shadow-sm" />
            </div>
          </AdvancedMarker>
        )}

        {/* Active Route Destination Marker */}
        {activeRoute && (
          <AdvancedMarker
            position={activeRoute.destination}
            title={`${activeRoute.destinationName} · ${activeRoute.durationMinutes} мин`}
            zIndex={45}
          >
            <div className="flex flex-col items-center gap-1 -translate-y-1">
              <span className="px-2 py-0.5 rounded-md bg-[#181C20] text-white text-[11px] font-semibold whitespace-nowrap shadow-md tabular-nums">
                {activeRoute.destinationName} · {activeRoute.durationMinutes} мин
              </span>
              <span className="w-3.5 h-3.5 rounded-full bg-light-primary border-2 border-white shadow-md" />
            </div>
          </AdvancedMarker>
        )}

        {/* AQI Station Markers */}
        {stations.map((station) => {
          const isSelected = station.id === selectedStationId;
          const tokens = getAqiVisualTokens(station.aqi);

          return (
            <AdvancedMarker
              key={station.id}
              position={{ lat: station.lat, lng: station.lng }}
              title={`${station.name} — AQI ${station.aqi} (${station.level})`}
              zIndex={isSelected ? 35 : 20}
              onClick={() => onSelectStation?.(station)}
            >
              <button
                type="button"
                aria-label={`${station.name}, бохирдол ${station.aqi} (${station.level})`}
                className="flex flex-col items-center gap-0.5 cursor-pointer focus:outline-none"
              >
                <span
                  className={`inline-flex items-center justify-center ${visualSize} rounded-full ${tokens.bgClass} ${tokens.textClass} font-semibold tabular-nums border-2 border-white shadow-sm transition-transform duration-150 ${
                    isSelected ? 'ring-2 ring-light-primary ring-offset-1 scale-110' : 'hover:scale-105'
                  }`}
                >
                  {station.aqi}
                </span>
                {isSelected && (
                  <span className="px-1.5 py-0.5 rounded bg-white/95 text-[11px] font-semibold text-light-on-surface border border-light-outline-variant whitespace-nowrap shadow-xs">
                    {station.name}
                  </span>
                )}
              </button>
            </AdvancedMarker>
          );
        })}
        </GoogleMap>
      </div>
    </div>
  );
};
