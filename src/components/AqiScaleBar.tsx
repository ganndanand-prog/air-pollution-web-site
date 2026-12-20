import React from 'react';
import { AQI_SCALE_LABELS } from '../data/airQualityData';

const AQI_SCALE_RANGES = ['0–50', '51–100', '101–150', '151–200', '201–300', '300+'];

interface AqiScaleBarProps {
  range: string;
  markerLeft: string;
  showLabels?: boolean;
  className?: string;
  level?: string;
}

export const AqiScaleBar: React.FC<AqiScaleBarProps> = ({
  range,
  markerLeft,
  showLabels = false,
  className = '',
  level,
}) => {
  return (
    <div
      className={`bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-2.5 ${className}`}
      role="region"
      aria-label={`Агаарын бохирдлын 6 түвшний хэмжүүр. Одоогийн бүс: ${level ? `${level}, ` : ''}${range}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-light-on-surface">
          Агаарын бохирдлын хэмжүүр
        </span>
        <span className="text-[12px] font-medium text-light-on-surface-variant tabular-nums">
          {level ? `${level} · ` : ''}{range}
        </span>
      </div>
      <div className="relative pt-1">
        <div className="grid grid-cols-6 gap-1 h-2.5 rounded-full overflow-hidden">
          <div className="bg-aqi-good rounded-l-full" />
          <div className="bg-aqi-moderate" />
          <div className="bg-aqi-sensitive" />
          <div className="bg-aqi-unhealthy" />
          <div className="bg-aqi-very-unhealthy" />
          <div className="bg-aqi-hazardous rounded-r-full" />
        </div>
        <div
          className="absolute top-0 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-light-on-surface shadow-sm transition-transform duration-300 ease-out"
          style={{ left: markerLeft }}
          aria-hidden="true"
        />
      </div>
      {showLabels && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-6 text-center">
            {AQI_SCALE_LABELS.map((label, idx) => (
              <div key={label} className="flex flex-col items-center px-0.5 min-w-0">
                <span className="text-[11px] font-medium text-light-on-surface truncate w-full">
                  {label}
                </span>
                <span className="text-[10px] text-light-on-surface-variant tabular-nums">
                  {AQI_SCALE_RANGES[idx]}
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between text-[11px] font-medium text-light-on-surface-variant">
            <span>← Бага · Цэвэр</span>
            <span>Өндөр · Муу →</span>
          </div>
          <p className="text-[12px] text-light-on-surface-variant leading-snug border-t border-light-outline-variant/50 pt-2">
            Агаарын тоо өндөр байх тусам бохирдол их, эрүүл мэндэд муу байдаг. 0–50 бол цэвэр,
            151-ээс дээш бол гадаа удахгүй байхыг зөвлөдөг.
          </p>
        </div>
      )}
    </div>
  );
};
