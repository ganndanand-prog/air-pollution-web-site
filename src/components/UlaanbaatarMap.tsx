import React, { useEffect } from 'react';
import { StationData, getAqiVisualTokens } from '../data/airQualityData';
import { DEFAULT_UB_CENTER } from '../data/trafficTypes';
import { GoogleTrafficMap } from './GoogleTrafficMap';
import { Icon } from './Icon';
import { useTraffic } from './TrafficContext';

interface UlaanbaatarMapProps {
  stations: StationData[];
  selectedStationId: string;
  onSelectStation: (station: StationData) => void;
  heightClass?: string;
  className?: string;
  compactMarkers?: boolean;
}

export const UlaanbaatarMap: React.FC<UlaanbaatarMapProps> = ({
  stations,
  selectedStationId,
  onSelectStation,
  heightClass = 'h-80',
  className = '',
  compactMarkers = false,
}) => {
  const {
    hasApiKey,
    origin,
    isUsingUserLocation,
    showTrafficLayer,
    setShowTrafficLayer,
    activateMaps,
  } = useTraffic();

  useEffect(() => {
    activateMaps();
  }, [activateMaps]);

  const selectedStation = stations.find((s) => s.id === selectedStationId);
  const mapCenter = selectedStation
    ? { lat: selectedStation.lat, lng: selectedStation.lng }
    : isUsingUserLocation
    ? origin
    : DEFAULT_UB_CENTER;

  return (
    <div className={`relative w-full flex flex-col ${className}`}>
      {hasApiKey ? (
        <GoogleTrafficMap
          center={mapCenter}
          zoom={12}
          stations={stations}
          selectedStationId={selectedStationId}
          onSelectStation={onSelectStation}
          userLocation={isUsingUserLocation ? origin : null}
          showTrafficLayer={showTrafficLayer}
          compactMarkers={compactMarkers}
          heightClass={heightClass}
        />
      ) : (
        <div
          className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-light-outline-variant bg-[#E9EDF2]`}
        >
          <svg
            viewBox="0 0 800 420"
            className="absolute inset-0 w-full h-full object-cover select-none"
            aria-hidden="true"
            preserveAspectRatio="xMidYMid slice"
          >
            <rect width="800" height="420" fill="#EAEFF4" />
            <path d="M0 70 Q180 35 390 65 T800 45 L800 0 L0 0 Z" fill="#E1E7EE" />
            <path d="M0 365 Q220 330 480 355 T800 330 L800 420 L0 420 Z" fill="#DEE5ED" />
            <path d="M40 195 L760 200" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
            <path d="M400 40 L405 385" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
            <path
              d="M0 295 C140 275, 270 305, 420 290 C570 275, 680 295, 800 280"
              fill="none"
              stroke="#CBD8E6"
              strokeWidth="12"
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 z-[2] pointer-events-none">
            {stations.map((station) => {
              const isSelected = station.id === selectedStationId;
              const tokens = getAqiVisualTokens(station.aqi);
              const visualSize = compactMarkers ? 'w-8 h-8 text-[12px]' : 'w-9 h-9 text-[12px]';

              return (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => onSelectStation(station)}
                  aria-label={`${station.name}, бохирдол ${station.aqi} (${station.level})`}
                  aria-pressed={isSelected}
                  style={{ top: station.mapTop, left: station.mapLeft }}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-full ${
                    isSelected ? 'z-20' : 'z-10 hover:z-20'
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center ${visualSize} rounded-full ${tokens.bgClass} ${tokens.textClass} font-semibold tabular-nums border-2 border-white shadow-sm`}
                  >
                    {station.aqi}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Subtle Interactive Traffic Layer Toggle */}
      {hasApiKey && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <button
            type="button"
            aria-pressed={showTrafficLayer}
            onClick={() => setShowTrafficLayer(!showTrafficLayer)}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border transition-colors whitespace-nowrap ${
              showTrafficLayer
                ? 'bg-light-primary text-white border-light-primary font-medium'
                : 'bg-white text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface'
            }`}
          >
            <Icon name="traffic" className="text-[16px]" />
            <span>{showTrafficLayer ? 'Түгжрэл харагдаж байна' : 'Түгжрэл харуулах'}</span>
          </button>

          {showTrafficLayer && (
            <div className="flex items-center gap-3 text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-1 rounded-full bg-[#16A34A]" aria-hidden="true" />
                Чөлөөтэй
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-1 rounded-full bg-[#D97706]" aria-hidden="true" />
                Дунд
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-1 rounded-full bg-[#DC2626]" aria-hidden="true" />
                Түгжрэлтэй
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
