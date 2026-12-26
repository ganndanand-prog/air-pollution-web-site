import React, { useState } from 'react';
import {
  ADVICE_CONTENT,
  AirMode,
  InsightResponse,
  MAP_GROUP_ADVICE,
  PRODUCT_HIGHLIGHTS,
  PRODUCT_UX_NOTES,
  PRODUCTS,
  ProductItem,
  ReadingPoint,
  StationData,
  TODAY_SINGLE_ADVICE,
  UX_GROUPS,
  UxGroupId,
  formatTemperature,
  formatTimeHHMM,
  formatWind,
  getAqiVisualTokens,
} from '../data/airQualityData';
import { SEVERITY_STYLES, formatCountdownMMSS } from '../data/trafficTypes';
import { AiInsightCard } from './AiInsightCard';
import { AqiHistoryChart } from './AqiHistoryChart';
import { AqiScaleBar } from './AqiScaleBar';
import { Icon } from './Icon';
import { InstallAppButton } from './InstallAppButton';
import { ProductImage } from './ProductImage';
import { PushNotifyButton } from './PushNotifyButton';
import { useTraffic } from './TrafficContext';
import { TrafficPanel } from './TrafficPanel';
import { UlaanbaatarMap } from './UlaanbaatarMap';

export interface SharedScreenProps {
  station: StationData;
  stations: StationData[];
  cleanest3: StationData[];
  dirtiest3: StationData[];
  avgAqi: number;
  cityLevel: string;
  updatedAt: string | null;
  weatherSource?: string | null;
  history: ReadingPoint[];
  isLoading: boolean;
  airMode: AirMode;
  uxGroup: UxGroupId;
  onSelectStation: (station: StationData) => void;
  onChangeAirMode: (mode: AirMode) => void;
  onChangeUxGroup: (group: UxGroupId) => void;
  onOpenProduct: (product: ProductItem) => void;
  onOpenStationPicker?: () => void;
  onRefresh: () => void;
  insight: InsightResponse | null;
  insightLoading: boolean;
  insightError: string | null;
  onRetryInsight: () => void;
  isLocating: boolean;
  locationMessage: string | null;
  onLocateMe: () => void;
  onOpenTraffic?: () => void;
}

interface MobileHeaderProps {
  title: string;
  subtitle: string;
  updatedAt: string | null;
  isLoading: boolean;
  isLocating: boolean;
  onRefresh: () => void;
  onLocateMe: () => void;
  onOpenStationPicker?: () => void;
  showInstall?: boolean;
}

const MobileTopHeader: React.FC<MobileHeaderProps> = ({
  title,
  subtitle,
  updatedAt,
  isLoading,
  isLocating,
  onRefresh,
  onLocateMe,
  onOpenStationPicker,
  showInstall = false,
}) => {
  return (
    <header className="px-4 pt-4 pb-2 flex items-center justify-between gap-2 max-w-3xl mx-auto w-full">
      {onOpenStationPicker ? (
        <button
          type="button"
          onClick={onOpenStationPicker}
          className="flex flex-col text-left rounded-xl px-2 py-1 -ml-2 min-h-[44px] justify-center hover:bg-white/40 transition-colors min-w-0"
          aria-label="Станц солих"
        >
          <span className="flex items-center gap-1 min-w-0">
            <span className="text-[19px] font-semibold leading-tight text-light-on-surface truncate">
              {title}
            </span>
            <Icon name="expand_more" className="text-[18px] text-light-on-surface-variant shrink-0" />
          </span>
          <span className="text-[12px] font-medium text-light-on-surface-variant tabular-nums truncate">
            {subtitle} · {formatTimeHHMM(updatedAt)}
          </span>
        </button>
      ) : (
        <div className="flex flex-col min-w-0 justify-center min-h-[44px]">
          <h1 className="text-[19px] font-semibold leading-tight text-light-on-surface truncate">
            {title}
          </h1>
          <span className="text-[12px] font-medium text-light-on-surface-variant tabular-nums truncate">
            {subtitle} · {formatTimeHHMM(updatedAt)}
          </span>
        </div>
      )}

      <div className="flex items-center gap-1.5 shrink-0">
        {showInstall && <InstallAppButton variant="mobile" />}
        <button
          type="button"
          onClick={onLocateMe}
          disabled={isLocating}
          aria-label="Миний байршлаар станц олох"
          title="Миний байршил"
          className="min-w-[44px] min-h-[44px] rounded-full bg-white/90 border border-light-outline-variant/80 flex items-center justify-center text-light-primary hover:bg-white transition-colors disabled:opacity-50"
        >
          <Icon
            name={isLocating ? 'sync' : 'my_location'}
            className={`text-[19px] ${isLocating ? 'animate-spin' : ''}`}
          />
        </button>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          aria-label="Мэдээлэл шинэчлэх"
          title="Шинэчлэх"
          className="min-w-[44px] min-h-[44px] rounded-full bg-white/90 border border-light-outline-variant/80 flex items-center justify-center text-light-primary hover:bg-white transition-colors disabled:opacity-50"
        >
          <Icon name="refresh" className={`text-[19px] ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </header>
  );
};

export const TodayScreen: React.FC<SharedScreenProps> = ({
  station,
  avgAqi,
  cityLevel,
  updatedAt,
  history,
  isLoading,
  airMode,
  onOpenStationPicker,
  onRefresh,
  insight,
  insightLoading,
  insightError,
  onRetryInsight,
  isLocating,
  locationMessage,
  onLocateMe,
  onOpenTraffic,
}) => {
  const {
    directions: liveDirections,
    nextRefreshMs,
    trafficActivated,
    quotaExceeded,
  } = useTraffic();
  const readyDirections = liveDirections.filter((d) => d.status === 'ready');
  const aqiTokens = getAqiVisualTokens(station.aqi);

  const pm25Level = station.pm25 <= 15 ? 'Бага' : station.pm25 <= 35 ? 'Дунд' : 'Өндөр';
  const pm25BarColor =
    station.pm25 <= 15 ? 'bg-aqi-good' : station.pm25 <= 35 ? 'bg-aqi-moderate' : 'bg-aqi-unhealthy';
  const pm25Width = `${Math.min(100, Math.max(12, Math.round((station.pm25 / 180) * 100)))}%`;

  const pm10Level = station.pm10 <= 30 ? 'Бага' : station.pm10 <= 75 ? 'Дунд' : 'Өндөр';
  const pm10BarColor =
    station.pm10 <= 30 ? 'bg-aqi-good' : station.pm10 <= 75 ? 'bg-aqi-moderate' : 'bg-aqi-sensitive';
  const pm10Width = `${Math.min(100, Math.max(12, Math.round((station.pm10 / 230) * 100)))}%`;

  const tempWidth =
    typeof station.temp === 'number'
      ? `${Math.min(100, Math.max(8, Math.round(((40 + station.temp) / 80) * 100)))}%`
      : '0%';
  const windWidth =
    typeof station.wind === 'number'
      ? `${Math.min(100, Math.max(8, Math.round((station.wind / 10) * 100)))}%`
      : '0%';

  return (
    <>
      <MobileTopHeader
        title={station.name}
        subtitle={station.district}
        updatedAt={updatedAt}
        isLoading={isLoading}
        isLocating={isLocating}
        onRefresh={onRefresh}
        onLocateMe={onLocateMe}
        onOpenStationPicker={onOpenStationPicker}
        showInstall
      />

      <main className="flex-1 px-4 pt-2 pb-4 flex flex-col gap-4 max-w-2xl mx-auto w-full">
        <PushNotifyButton variant="mobile" />

        {locationMessage && (
          <p className="text-[12px] font-medium text-light-on-surface-variant text-center">
            {locationMessage}
          </p>
        )}

        {/* Single Focal Anchor: Hero AQI Ring + Plain-Language Action Verdict */}
        <section className="flex flex-col items-center gap-3 py-2 text-center">
          <button
            type="button"
            onClick={onOpenStationPicker}
            aria-label={`${station.name}, агаарын бохирдлын тоо ${station.aqi} (${station.level}). Станц солих бол дарна уу.`}
            className={`w-40 h-40 rounded-full bg-white border-[7px] ${aqiTokens.borderClass} flex flex-col items-center justify-center gap-0.5 shadow-sm active:scale-[0.98] transition-transform duration-150`}
          >
            <span className="text-[11px] font-semibold text-light-on-surface-variant leading-tight">
              Бохирдлын тоо
            </span>
            <span className="text-[56px] font-light leading-none tabular-nums text-light-on-surface">
              {station.aqi}
            </span>
            <span className="text-[13px] font-semibold text-light-on-surface pt-0.5">
              {station.level}
            </span>
          </button>

          <p className="text-[14px] text-light-on-surface leading-snug max-w-[34ch]">
            {TODAY_SINGLE_ADVICE[airMode]}
          </p>
          <p className="text-[12px] text-light-on-surface-variant leading-snug max-w-[34ch]">
            Тоо бага байвал цэвэр, өндөр байх тусам агаар муу байдаг.
          </p>
        </section>

        {/* Key Measurements (Chunked 2x2 Grid, zero pill clutter) */}
        <section className="grid grid-cols-2 gap-3" aria-label="Үндсэн үзүүлэлтүүд">
          <article className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1 text-[12px]">
              <span className="font-medium text-light-on-surface-variant">PM2.5</span>
              <span className="font-semibold text-light-on-surface">{pm25Level}</span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-[26px] font-normal leading-none tabular-nums text-light-on-surface">
                {station.pm25}
              </span>
              <span className="text-[12px] text-light-on-surface-variant">мкг/м³</span>
            </div>
            <div className="h-1.5 w-full bg-light-surface-container-low rounded-full overflow-hidden">
              <div
                className={`h-full ${pm25BarColor} rounded-full transition-all duration-300`}
                style={{ width: pm25Width }}
              />
            </div>
          </article>

          <article className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1 text-[12px]">
              <span className="font-medium text-light-on-surface-variant">PM10</span>
              <span className="font-semibold text-light-on-surface">{pm10Level}</span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-[26px] font-normal leading-none tabular-nums text-light-on-surface">
                {station.pm10}
              </span>
              <span className="text-[12px] text-light-on-surface-variant">мкг/м³</span>
            </div>
            <div className="h-1.5 w-full bg-light-surface-container-low rounded-full overflow-hidden">
              <div
                className={`h-full ${pm10BarColor} rounded-full transition-all duration-300`}
                style={{ width: pm10Width }}
              />
            </div>
          </article>

          <article className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1 text-[12px]">
              <span className="font-medium text-light-on-surface-variant">Дулаан</span>
              {typeof station.feelsLike === 'number' && (
                <span className="text-light-on-surface-variant tabular-nums">
                  Мэдр. {formatTemperature(station.feelsLike)}
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-[26px] font-normal leading-none tabular-nums text-light-on-surface">
                {formatTemperature(station.temp)}
              </span>
            </div>
            <div className="h-1.5 w-full bg-light-surface-container-low rounded-full overflow-hidden">
              <div
                className="h-full bg-light-primary rounded-full transition-all duration-300"
                style={{ width: tempWidth }}
              />
            </div>
          </article>

          <article className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1 text-[12px]">
              <span className="font-medium text-light-on-surface-variant">Салхи</span>
              {typeof station.humidity === 'number' && (
                <span className="text-light-on-surface-variant tabular-nums">
                  Чийг {station.humidity}%
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-[26px] font-normal leading-none tabular-nums text-light-on-surface">
                {formatWind(station.wind)}
              </span>
              <span className="text-[12px] text-light-on-surface-variant">м/с</span>
            </div>
            <div className="h-1.5 w-full bg-light-surface-container-low rounded-full overflow-hidden">
              <div
                className="h-full bg-aqi-very-unhealthy rounded-full transition-all duration-300"
                style={{ width: windWidth }}
              />
            </div>
          </article>
        </section>

        {/* Scale & Trend */}
        <AqiScaleBar
          range={station.range}
          markerLeft={station.markerLeft}
          level={station.level}
          showLabels
        />

        <AqiHistoryChart
          history={history}
          avgAqi={avgAqi}
          cityLevel={cityLevel}
          isLoading={isLoading}
        />

        {/* Live Traffic Glance Card */}
        <section className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Icon name="traffic" className="text-[18px] text-light-primary shrink-0" />
              <h2 className="text-[15px] font-semibold text-light-on-surface truncate">
                Замын түгжрэл
              </h2>
            </div>
            {onOpenTraffic && (
              <button
                type="button"
                onClick={onOpenTraffic}
                className="text-[13px] font-semibold text-light-primary whitespace-nowrap"
              >
                Бүгдийг харах
              </button>
            )}
          </div>
          <p className="text-[12px] text-light-on-surface-variant tabular-nums">
            {quotaExceeded
              ? 'Google Maps өдрийн хязгаарт хүрсэн тул түр зогссон'
              : trafficActivated
              ? `Google Maps шууд · Дараагийн шинэчлэлт ${formatCountdownMMSS(nextRefreshMs)}`
              : 'Шууд түгжрэл болон 4 чиглэлийн хугацааг шалгах'}
          </p>
          {readyDirections.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 pt-1">
              {readyDirections.map((d) => (
                <button
                  key={d.direction}
                  type="button"
                  onClick={onOpenTraffic}
                  className="text-left bg-light-surface-container-low/70 rounded-xl px-3 py-2 flex flex-col gap-0.5"
                >
                  <span className="text-[11px] text-light-on-surface-variant truncate">
                    {d.directionLabel} · {d.destinationName}
                  </span>
                  <span className="text-[14px] font-semibold tabular-nums text-light-on-surface">
                    {d.durationMinutes} мин{' '}
                    <span className={`text-[11px] font-medium ${SEVERITY_STYLES[d.severity].textClass}`}>
                      {d.severityLabel}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : quotaExceeded ? (
            <p className="text-[13px] text-light-on-surface-variant">
              Түгжрэлийн мэдээлэл одоогоор түр хязгаарлагдсан байна.
            </p>
          ) : trafficActivated ? (
            <p className="text-[13px] text-light-on-surface-variant">
              Чиглэл бүрийн хугацааг ачаалж байна...
            </p>
          ) : (
            onOpenTraffic && (
              <button
                type="button"
                onClick={onOpenTraffic}
                className="self-start min-h-[38px] px-4 rounded-xl bg-light-primary text-white text-[13px] font-medium hover:opacity-95 transition-opacity"
              >
                Түгжрэл шалгах
              </button>
            )
          )}
        </section>

        {/* Tailored Station Summary */}
        <AiInsightCard
          station={station}
          insight={insight}
          isLoading={insightLoading}
          error={insightError}
          onRetry={onRetryInsight}
        />
      </main>
    </>
  );
};

export const TrafficScreen: React.FC<SharedScreenProps> = ({
  station,
  stations,
  updatedAt,
  isLoading,
  onSelectStation,
  onOpenStationPicker,
  onRefresh,
  isLocating,
  onLocateMe,
}) => {
  const { nextRefreshMs, lastUpdatedAt, refreshTraffic, isRefreshing, quotaExceeded } =
    useTraffic();

  return (
    <>
      <MobileTopHeader
        title="Замын түгжрэл"
        subtitle={
          quotaExceeded
            ? 'Хязгаарт хүрсэн'
            : `Дараагийнх ${formatCountdownMMSS(nextRefreshMs)}`
        }
        updatedAt={lastUpdatedAt ?? updatedAt}
        isLoading={isLoading || isRefreshing}
        isLocating={isLocating}
        onRefresh={refreshTraffic}
        onLocateMe={onLocateMe}
        onOpenStationPicker={onOpenStationPicker}
      />

      <main className="flex-1 px-4 pt-2 pb-4 flex flex-col gap-4 max-w-3xl mx-auto w-full">
        <TrafficPanel
          stations={stations}
          selectedStationId={station.id}
          onSelectStation={onSelectStation}
          compact
        />
      </main>
    </>
  );
};

export const MapScreen: React.FC<SharedScreenProps> = ({
  station,
  stations,
  cleanest3,
  dirtiest3,
  updatedAt,
  isLoading,
  airMode,
  uxGroup,
  onSelectStation,
  onChangeUxGroup,
  onOpenStationPicker,
  onRefresh,
  insight,
  insightLoading,
  insightError,
  onRetryInsight,
  isLocating,
  locationMessage,
  onLocateMe,
}) => {
  const [rankingTab, setRankingTab] = useState<'cleanest' | 'dirtiest'>('cleanest');
  const displayedStations = rankingTab === 'cleanest' ? cleanest3 : dirtiest3;

  return (
    <>
      <MobileTopHeader
        title="Газрын зураг"
        subtitle={`${station.name} · Бохирдол ${station.aqi}`}
        updatedAt={updatedAt}
        isLoading={isLoading}
        isLocating={isLocating}
        onRefresh={onRefresh}
        onLocateMe={onLocateMe}
        onOpenStationPicker={onOpenStationPicker}
      />

      <main className="flex-1 px-4 pt-2 pb-4 flex flex-col gap-4 max-w-3xl mx-auto w-full">
        {locationMessage && (
          <p className="text-[12px] font-medium text-light-on-surface-variant">{locationMessage}</p>
        )}

        {/* Map Canvas */}
        <UlaanbaatarMap
          stations={stations}
          selectedStationId={station.id}
          onSelectStation={onSelectStation}
          heightClass="h-80"
        />

        {/* Quick Group Filter + Instant Contextual Guidance */}
        <section className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-3">
          <div
            role="group"
            aria-label="Хэрэглэгчийн бүлэг"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {UX_GROUPS.map((grp) => {
              const active = uxGroup === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeUxGroup(grp.id)}
                  className={`shrink-0 whitespace-nowrap min-h-[38px] px-3.5 rounded-xl text-[13px] font-medium transition-colors duration-150 ${
                    active
                      ? 'bg-light-primary text-white'
                      : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {grp.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="text-[14px] text-light-on-surface leading-snug border-t border-light-outline-variant/50 pt-2.5">
            {MAP_GROUP_ADVICE[airMode][uxGroup]}
          </p>
        </section>

        {/* Cleanest / Dirtiest 3 Ranking */}
        <section className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-light-on-surface">
              Станцын харьцуулалт
            </h2>
            <div
              role="tablist"
              aria-label="Станцын эрэмбэ"
              className="inline-flex items-center gap-1 bg-light-surface-container-low p-1 rounded-xl shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={rankingTab === 'cleanest'}
                onClick={() => setRankingTab('cleanest')}
                className={`min-h-[34px] px-3 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors ${
                  rankingTab === 'cleanest'
                    ? 'bg-white text-light-on-surface shadow-xs'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Цэвэр 3
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rankingTab === 'dirtiest'}
                onClick={() => setRankingTab('dirtiest')}
                className={`min-h-[34px] px-3 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors ${
                  rankingTab === 'dirtiest'
                    ? 'bg-white text-light-on-surface shadow-xs'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Бохир 3
              </button>
            </div>
          </div>

          <div className="flex flex-col divide-y divide-light-outline-variant/50">
            {displayedStations.map((rankedStation, index) => {
              const tokens = getAqiVisualTokens(rankedStation.aqi);
              const isSelected = rankedStation.id === station.id;
              return (
                <button
                  key={rankedStation.id}
                  type="button"
                  onClick={() => onSelectStation(rankedStation)}
                  className={`w-full text-left px-2 py-3 min-h-[60px] flex items-center justify-between gap-3 rounded-xl transition-colors ${
                    isSelected ? 'bg-light-primary/8' : 'hover:bg-light-surface-container-low/70'
                  }`}
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-[15px] font-semibold text-light-on-surface truncate">
                      {index + 1}. {rankedStation.name}
                    </span>
                    <span className="text-[12px] text-light-on-surface-variant truncate">
                      {rankedStation.district} · {rankedStation.level}
                    </span>
                  </div>
                  <span
                    className={`min-w-[48px] text-center text-[14px] font-semibold tabular-nums ${tokens.bgClass} ${tokens.textClass} px-2.5 py-1 rounded-lg shrink-0`}
                  >
                    {rankedStation.aqi}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <AiInsightCard
          station={station}
          insight={insight}
          isLoading={insightLoading}
          error={insightError}
          onRetry={onRetryInsight}
        />
      </main>
    </>
  );
};

export const AdviceScreen: React.FC<SharedScreenProps> = ({
  station,
  updatedAt,
  isLoading,
  airMode,
  uxGroup,
  onChangeUxGroup,
  onOpenStationPicker,
  onRefresh,
  insight,
  insightLoading,
  insightError,
  onRetryInsight,
  isLocating,
  onLocateMe,
}) => {
  const activeGroupLabel = UX_GROUPS.find((g) => g.id === uxGroup)?.label ?? 'Энгийн';
  const content = ADVICE_CONTENT[airMode][uxGroup];

  return (
    <>
      <MobileTopHeader
        title="Зөвлөгөө"
        subtitle={`${station.name} · Бохирдол ${station.aqi} · ${station.level}`}
        updatedAt={updatedAt}
        isLoading={isLoading}
        isLocating={isLocating}
        onRefresh={onRefresh}
        onLocateMe={onLocateMe}
        onOpenStationPicker={onOpenStationPicker}
      />

      <main className="flex-1 px-4 pt-2 pb-4 flex flex-col gap-4 max-w-3xl mx-auto w-full">
        {/* Group Selector immediately grouped with the advice it filters (Law of Proximity) */}
        <section className="flex flex-col gap-3">
          <div
            role="group"
            aria-label="Хэрэглэгчийн бүлэг"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {UX_GROUPS.map((grp) => {
              const active = uxGroup === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeUxGroup(grp.id)}
                  className={`shrink-0 whitespace-nowrap min-h-[40px] px-3.5 rounded-xl text-[13px] font-medium transition-colors duration-150 ${
                    active
                      ? 'bg-light-primary text-white'
                      : 'bg-white/90 text-light-on-surface-variant border border-light-outline-variant/70 hover:bg-white'
                  }`}
                >
                  {grp.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-light-on-surface">
                {activeGroupLabel} — өнөөдрийн алхмууд
              </h2>
            </div>

            <div className="flex flex-col divide-y divide-light-outline-variant/60">
              {content.items.map((item) => (
                <div key={item.title} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-xl ${item.tintClass} flex items-center justify-center shrink-0`}
                  >
                    <Icon name={item.icon} className="text-[20px] text-light-on-surface" />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-[15px] font-semibold text-light-on-surface">{item.title}</h3>
                    <p className="text-[14px] text-light-on-surface-variant leading-snug">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-light-outline-variant/60 pt-3 flex items-baseline gap-2 text-[14px]">
              <span className="font-semibold text-light-primary shrink-0">Үгүй бол:</span>
              <span className="text-light-on-surface leading-snug">{content.fallback}</span>
            </div>
          </div>
        </section>

        <AiInsightCard
          station={station}
          insight={insight}
          isLoading={insightLoading}
          error={insightError}
          onRetry={onRetryInsight}
        />
      </main>
    </>
  );
};

export const ProductsScreen: React.FC<SharedScreenProps> = ({
  station,
  updatedAt,
  isLoading,
  airMode,
  uxGroup,
  onChangeUxGroup,
  onOpenProduct,
  onOpenStationPicker,
  onRefresh,
  isLocating,
  onLocateMe,
}) => {
  const highlightedIds = PRODUCT_HIGHLIGHTS[airMode][uxGroup];

  return (
    <>
      <MobileTopHeader
        title="Хамгаалах хэрэгсэл"
        subtitle={`${station.name} · Бохирдол ${station.aqi} · ${station.level}`}
        updatedAt={updatedAt}
        isLoading={isLoading}
        isLocating={isLocating}
        onRefresh={onRefresh}
        onLocateMe={onLocateMe}
        onOpenStationPicker={onOpenStationPicker}
      />

      <main className="flex-1 px-4 pt-2 pb-4 flex flex-col gap-4 max-w-3xl mx-auto w-full">
        {/* Group Filter + Note grouped together */}
        <section className="flex flex-col gap-2.5">
          <div
            role="group"
            aria-label="Хэрэглэгчийн бүлэг"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {UX_GROUPS.map((grp) => {
              const active = uxGroup === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeUxGroup(grp.id)}
                  className={`shrink-0 whitespace-nowrap min-h-[40px] px-3.5 rounded-xl text-[13px] font-medium transition-colors duration-150 ${
                    active
                      ? 'bg-light-primary text-white'
                      : 'bg-white/90 text-light-on-surface-variant border border-light-outline-variant/70 hover:bg-white'
                  }`}
                >
                  {grp.productAllLabel ?? grp.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="text-[14px] text-light-on-surface-variant leading-snug px-0.5">
            {PRODUCT_UX_NOTES[airMode][uxGroup]}
          </p>
        </section>

        {/* Clean Product Cards (Single Highlight for Recommended) */}
        <section className="flex flex-col gap-3" aria-label="Барааны жагсаалт">
          {PRODUCTS.map((product) => {
            const isHighlighted = highlightedIds.includes(product.id);
            return (
              <button
                key={product.id}
                type="button"
                onClick={() => onOpenProduct(product)}
                className={`w-full text-left bg-white/95 border rounded-2xl p-4 flex items-center gap-4 transition-colors duration-150 hover:bg-white ${
                  isHighlighted ? 'border-light-primary' : 'border-light-outline-variant/70'
                }`}
              >
                <ProductImage
                  src={product.image}
                  fallbackSrc={product.fallbackImage}
                  alt={product.name}
                  className="w-20 h-20 rounded-xl object-cover shrink-0 border border-light-outline-variant/50"
                />
                <div className="flex-1 flex flex-col gap-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-[16px] font-semibold text-light-on-surface truncate">
                      {product.name}
                    </h2>
                    <span className="text-[15px] font-semibold tabular-nums text-light-primary shrink-0">
                      {product.price}
                    </span>
                  </div>
                  <p className="text-[13px] text-light-on-surface-variant leading-snug">
                    {product.description}
                  </p>
                  <p className="text-[12px] font-medium text-light-on-surface-variant pt-0.5">
                    {product.defaultTag}
                    {isHighlighted ? (
                      <>
                        {' · '}
                        <span className="text-light-primary font-semibold">Энэ нөхцөлд зөвлөсөн</span>
                      </>
                    ) : null}
                  </p>
                </div>
              </button>
            );
          })}
        </section>
      </main>
    </>
  );
};
