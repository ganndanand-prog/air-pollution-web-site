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
      aria-label="Станцын товч зөвлөмж"
      className={`bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex items-center gap-2 min-w-0">
          <Icon name="psychology" className="text-[20px] text-light-primary shrink-0" />
          <h2 className="text-[15px] font-semibold text-light-on-surface whitespace-nowrap">
            Ухаалаг зөвлөмж
          </h2>
        </div>
        <p className="text-[12px] font-medium text-light-on-surface-variant tabular-nums truncate">
          {station.name} · Бохирдол {station.aqi} · {displayLevel}
        </p>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2 py-1" aria-busy="true" aria-label="Зөвлөмж ачаалж байна">
          <div className="h-4 w-full bg-light-surface-container-low rounded animate-pulse" />
          <div className="h-4 w-11/12 bg-light-surface-container-low rounded animate-pulse" />
          <div className="h-4 w-3/4 bg-light-surface-container-low rounded animate-pulse" />
        </div>
      ) : error ? (
        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="text-[13px] text-light-on-surface-variant leading-snug">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[40px] px-3 rounded-xl bg-light-surface-container-low text-[12px] font-semibold text-light-primary hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0"
          >
            Дахин оролдох
          </button>
        </div>
      ) : insight ? (
        <>
          <p className="text-[14px] text-light-on-surface leading-relaxed max-w-[70ch]">
            {insight.text}
          </p>
          <div className="border-t border-light-outline-variant/60 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px]">
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-medium text-light-on-surface-variant">
                Зөвлөх маск
              </span>
              <span className="font-medium text-light-on-surface">{insight.mask}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-medium text-light-on-surface-variant">
                Онцгой анхаарах бүлэг
              </span>
              <span className="font-medium text-light-on-surface">{insight.warnGroup}</span>
            </div>
          </div>
        </>
      ) : (
        <p className="text-[13px] text-light-on-surface-variant leading-snug">
          Станц сонгож товч зөвлөмж авна уу.
        </p>
      )}
    </section>
  );
};
