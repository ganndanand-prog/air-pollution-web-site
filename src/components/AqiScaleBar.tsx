import React from 'react';
import { AQI_SCALE_LABELS } from '../data/airQualityData';

interface AqiScaleBarProps {
  range: string;
  markerLeft: string;
  showLabels?: boolean;
  className?: string;
}

export const AqiScaleBar: React.FC<AqiScaleBarProps> = ({
  range,
  markerLeft,
  showLabels = false,
  className = '',
}) => {
  return (
    <div
      className={`bg-light-surface-container-lowest/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-2.5 ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[14px] font-semibold text-light-on-surface">6 түвшний шкал</span>
        <span className="text-[12px] font-medium text-light-on-surface-variant tabular-nums">
          {range}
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
          className="absolute top-0 -translate-x-1/2 w-4 h-4 rounded-full bg-light-surface-container-lowest border-2 border-light-on-surface transition-all duration-300 ease-out"
          style={{ left: markerLeft }}
          aria-hidden="true"
        />
      </div>
      {showLabels && (
        <div className="grid grid-cols-6 text-center text-[11px] font-medium text-light-on-surface-variant">
          {AQI_SCALE_LABELS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      )}
    </div>
  );
};
