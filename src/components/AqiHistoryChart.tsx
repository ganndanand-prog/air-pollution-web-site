import React, { useMemo, useState } from 'react';
import { ReadingPoint, formatTimeHHMM, getAqiVisualTokens } from '../data/airQualityData';

interface AqiHistoryChartProps {
  history: ReadingPoint[];
  avgAqi: number;
  cityLevel: string;
  isLoading?: boolean;
  className?: string;
}

function getLevelLabel(aqi: number): string {
  if (aqi <= 50) return 'Сайн';
  if (aqi <= 100) return 'Дунд';
  if (aqi <= 150) return 'Мэдрэмтгий';
  if (aqi <= 200) return 'Муу';
  if (aqi <= 300) return 'Маш муу';
  return 'Аюултай';
}

function bucketLast24Hours(history: ReadingPoint[]): ReadingPoint[] {
  if (history.length <= 24) {
    return history;
  }

  const buckets = new Map<number, { sum: number; count: number; lastAt: string; lastCount: number }>();
  for (const point of history) {
    const ms = Date.parse(point.at);
    if (!Number.isFinite(ms)) continue;
    const hourKey = Math.floor(ms / (60 * 60 * 1000));
    const existing = buckets.get(hourKey);
    if (existing) {
      existing.sum += point.avgAqi;
      existing.count += 1;
      existing.lastAt = point.at;
      existing.lastCount = point.stationCount;
    } else {
      buckets.set(hourKey, {
        sum: point.avgAqi,
        count: 1,
        lastAt: point.at,
        lastCount: point.stationCount,
      });
    }
  }

  return Array.from(buckets.entries())
    .sort((a, b) => a[0] - b[0])
    .slice(-24)
    .map(([, b]) => {
      const avg = Math.round(b.sum / b.count);
      return {
        at: b.lastAt,
        avgAqi: avg,
        level: getLevelLabel(avg),
        stationCount: b.lastCount,
      };
    });
}

export const AqiHistoryChart: React.FC<AqiHistoryChartProps> = ({
  history,
  avgAqi,
  cityLevel,
  isLoading = false,
  className = '',
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const points = useMemo(() => bucketLast24Hours(history), [history]);
  const maxVal = Math.max(100, ...points.map((p) => p.avgAqi));
  const activePoint = selectedIdx !== null ? points[selectedIdx] : points[points.length - 1];
  const activeAqi = activePoint ? activePoint.avgAqi : avgAqi;
  const activeLevel = activePoint ? activePoint.level : cityLevel;
  const avgTokens = getAqiVisualTokens(activeAqi);

  return (
    <section
      aria-label="Сүүлийн 24 цагийн агаарын бохирдлын түүх"
      className={`bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-3 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col min-w-0">
          <h3 className="text-[14px] font-semibold text-light-on-surface truncate">
            24 цагийн хандлага
          </h3>
          <span className="text-[12px] text-light-on-surface-variant">
            Хотын дундаж{activePoint ? ` · ${formatTimeHHMM(activePoint.at)}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`text-[12px] font-semibold tabular-nums px-2.5 py-1 rounded-lg whitespace-nowrap ${avgTokens.bgClass} ${avgTokens.textClass}`}
          >
            Бохирдол {activeAqi} · {activeLevel}
          </span>
        </div>
      </div>

      {isLoading && points.length === 0 ? (
        <div className="h-20 w-full rounded-xl bg-light-surface-container-low animate-pulse" />
      ) : points.length === 0 ? (
        <div className="h-20 w-full rounded-xl bg-light-surface-container-low/70 flex items-center justify-center px-4 text-center text-[13px] text-light-on-surface-variant">
          Түүхэн мэдээлэл хуримтлагдаж байна
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-end gap-1 h-20 pt-1">
            {points.map((point, idx) => {
              const heightPct = Math.max(14, Math.round((point.avgAqi / maxVal) * 100));
              const tokens = getAqiVisualTokens(point.avgAqi);
              const isActive =
                selectedIdx === idx || (selectedIdx === null && idx === points.length - 1);

              return (
                <button
                  key={`${point.at}-${idx}`}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onMouseLeave={() => setSelectedIdx(null)}
                  onFocus={() => setSelectedIdx(idx)}
                  onBlur={() => setSelectedIdx(null)}
                  onClick={() => setSelectedIdx(selectedIdx === idx ? null : idx)}
                  aria-label={`${formatTimeHHMM(point.at)} дундаж бохирдол ${point.avgAqi} (${point.level})`}
                  aria-pressed={isActive}
                  className="flex-1 min-w-[8px] max-w-[32px] h-full flex items-end group rounded-t-[4px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-light-primary"
                >
                  <span
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t-[4px] transition-opacity duration-150 ${tokens.bgClass} ${
                      isActive
                        ? 'opacity-100 ring-1 ring-light-on-surface/50'
                        : 'opacity-70 group-hover:opacity-100'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-light-on-surface-variant tabular-nums pt-1 border-t border-light-outline-variant/50">
            <span>{formatTimeHHMM(points[0]?.at)}</span>
            <span className="text-light-on-surface-variant/80">
              {selectedIdx !== null ? 'Багана дээр дарж солих' : 'Багана өндөр = агаар муу'}
            </span>
            <span>{formatTimeHHMM(points[points.length - 1]?.at)}</span>
          </div>
        </div>
      )}
    </section>
  );
};
