import React from 'react';
import { InsightResponse, StationData } from '../data/airQualityData';
import { Icon } from './Icon';

interface AiInsightCardProps {
  station: StationData;
  insight: InsightResponse | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  className?: string;
}

export const AiInsightCard: React.FC<AiInsightCardProps> = ({
  station,
  insight,
  isLoading,
  error,
  onRetry,
  className = '',
}) => {
  const displayLevel = insight?.level || station.level;

  return (
    <section
      aria-label="AI зөвлөгөө"
      className={`bg-white/95 border border-light-outline-variant/80 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Icon name="auto_awesome" className="text-[20px] text-light-primary shrink-0" />
          <h2 className="text-[16px] font-semibold text-light-on-surface whitespace-nowrap">
            AI зөвлөгөө
          </h2>
        </div>
        <div className="flex items-center gap-1.5 text-[12px] font-medium text-light-on-surface-variant tabular-nums truncate">
          <span className="truncate">{station.name}</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">AQI {station.aqi}</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">{displayLevel}</span>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2 py-1" aria-busy="true" aria-label="AI зөвлөгөө ачаалж байна">
          <div className="h-4 w-full bg-light-surface-container-low rounded animate-pulse" />
          <div className="h-4 w-11/12 bg-light-surface-container-low rounded animate-pulse" />
          <div className="h-4 w-4/5 bg-light-surface-container-low rounded animate-pulse" />
        </div>
      ) : error ? (
        <div className="flex items-center justify-between gap-3 py-1">
          <p className="text-[13px] text-light-on-surface-variant leading-snug">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="text-[12px] font-semibold text-light-primary hover:underline whitespace-nowrap shrink-0 px-2 py-1"
          >
            Дахин оролдох
          </button>
        </div>
      ) : insight ? (
        <>
          <p className="text-[14px] text-light-on-surface leading-relaxed">{insight.text}</p>
          <div className="border-t border-light-outline-variant/60 pt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px]">
            <div className="flex items-baseline gap-1.5">
              <span className="font-semibold text-light-on-surface shrink-0">Маск:</span>
              <span className="text-light-on-surface-variant">{insight.mask}</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-semibold text-light-on-surface shrink-0">Анхаарах:</span>
              <span className="text-light-on-surface-variant">{insight.warnGroup}</span>
            </div>
          </div>
        </>
      ) : (
        <p className="text-[13px] text-light-on-surface-variant leading-snug">
          Станц сонгож AI зөвлөгөө авна уу.
        </p>
      )}
    </section>
  );
};
