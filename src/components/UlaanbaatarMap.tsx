import React from 'react';
import { StationData, getAqiVisualTokens } from '../data/airQualityData';

interface UlaanbaatarMapProps {
  stations: StationData[];
  selectedStationId: string;
  onSelectStation: (station: StationData) => void;
  heightClass?: string;
  compactMarkers?: boolean;
}

export const UlaanbaatarMap: React.FC<UlaanbaatarMapProps> = ({
  stations,
  selectedStationId,
  onSelectStation,
  heightClass = 'h-80',
  compactMarkers = false,
}) => {
  return (
    <div
      className={`relative w-full ${heightClass} rounded-[16px] overflow-hidden border border-light-outline-variant bg-[#E9EDF2]`}
    >
      {/* Topographic Fallback Layer (always visible beneath iframe or if iframe is blocked) */}
      <svg
        viewBox="0 0 800 420"
        className="absolute inset-0 w-full h-full object-cover select-none"
        aria-hidden="true"
        preserveAspectRatio="xMidYMid slice"
      >
        <rect width="800" height="420" fill="#EAEFF4" />
        {/* Subtle terrain contour bands */}
        <path
          d="M0 70 Q180 35 390 65 T800 45 L800 0 L0 0 Z"
          fill="#E1E7EE"
        />
        <path
          d="M0 365 Q220 330 480 355 T800 330 L800 420 L0 420 Z"
          fill="#DEE5ED"
        />
        {/* Major road grid lines (Peace Ave, Chinggis Ave, Narny Zam) */}
        <path
          d="M40 195 L760 200"
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M400 40 L405 385"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M120 130 L680 155"
          stroke="#F7F9FC"
          strokeWidth="2.5"
        />
        <path
          d="M90 250 L710 265"
          stroke="#F7F9FC"
          strokeWidth="2.5"
        />
        {/* Tuul River curve */}
        <path
          d="M0 295 C140 275, 270 305, 420 290 C570 275, 680 295, 800 280"
          fill="none"
          stroke="#CBD8E6"
          strokeWidth="12"
          strokeLinecap="round"
        />
        {/* Subtle map district labels */}
        <text x="415" y="185" fill="#707882" fontSize="11" fontWeight="500">
          Сүхбаатарын талбай
        </text>
        <text x="530" y="298" fill="#64748B" fontSize="10" fontWeight="500">
          Туул гол
        </text>
      </svg>

      {/* Real Google Maps (Silver Style) */}
      <iframe
        title="Улаанбаатарын агаарын чанарын газрын зураг"
        className="relative z-[1] w-full h-full border-0 google-map-silver opacity-90"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        src="https://maps.google.com/maps?q=47.9084,106.9177&z=12&output=embed"
      />

      {/* Interactive Station AQI Pins Overlay */}
      <div className="absolute inset-0 z-[2] pointer-events-none">
        {stations.map((station) => {
          const isSelected = station.id === selectedStationId;
          const tokens = getAqiVisualTokens(station.aqi);
          const sizeClass = compactMarkers ? 'w-8 h-8 text-[12px]' : 'w-9 h-9 text-[12px]';

          return (
            <button
              key={station.id}
              type="button"
              onClick={() => onSelectStation(station)}
              aria-label={`${station.name} AQI ${station.aqi}`}
              aria-pressed={isSelected}
              style={{ top: station.mapTop, left: station.mapLeft }}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 group focus-visible:outline-none"
            >
              <span
                className={`inline-flex items-center justify-center ${sizeClass} rounded-full ${tokens.bgClass} ${tokens.textClass} font-medium tabular-nums transition-transform duration-150 ${
                  isSelected
                    ? 'ring-2 ring-light-primary ring-offset-2 scale-110 border-2 border-white shadow-sm'
                    : 'border-2 border-white group-hover:scale-105 shadow-xs'
                }`}
              >
                {station.aqi}
              </span>
              {isSelected && (
                <span className="px-1.5 py-0.5 rounded bg-white/95 text-[10px] font-semibold text-light-on-surface border border-light-outline-variant whitespace-nowrap shadow-xs">
                  {station.name}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
