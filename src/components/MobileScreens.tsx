import React, { useState } from 'react';
import {
  ADVICE_CONTENT,
  AirMode,
  InsightResponse,
  PRODUCT_HIGHLIGHTS,
  PRODUCT_UX_NOTES,
  PRODUCTS,
  ProductItem,
  ReadingPoint,
  StationData,
  UX_GROUPS,
  UxGroupId,
  formatTimeHHMM,
  getAqiVisualTokens,
} from '../data/airQualityData';
import { AiInsightCard } from './AiInsightCard';
import { AqiHistoryChart } from './AqiHistoryChart';
import { AqiScaleBar } from './AqiScaleBar';
import { Icon } from './Icon';
import { InstallAppButton } from './InstallAppButton';
import { ProductImage } from './ProductImage';
import { UlaanbaatarMap } from './UlaanbaatarMap';

export interface SharedScreenProps {
  station: StationData;
  stations: StationData[];
  cleanest3: StationData[];
  dirtiest3: StationData[];
  avgAqi: number;
  cityLevel: string;
  updatedAt: string | null;
  history: ReadingPoint[];
  isLoading: boolean;
  airMode: AirMode;
  uxGroup: UxGroupId;
  onSelectStation: (station: StationData) => void;
  onChangeAirMode: (mode: AirMode) => void;
  onChangeUxGroup: (group: UxGroupId) => void;
  onOpenProduct: (product: ProductItem) => void;
  onRefresh: () => void;
  insight: InsightResponse | null;
  insightLoading: boolean;
  insightError: string | null;
  onRetryInsight: () => void;
  isLocating: boolean;
  locationMessage: string | null;
  onLocateMe: () => void;
}

interface TodayScreenProps extends SharedScreenProps {
  onOpenStationPicker: () => void;
}

export const TodayScreen: React.FC<TodayScreenProps> = ({
  station,
  avgAqi,
  cityLevel,
  updatedAt,
  history,
  isLoading,
  airMode,
  onOpenStationPicker,
  onChangeAirMode,
  onRefresh,
  insight,
  insightLoading,
  insightError,
  onRetryInsight,
  isLocating,
  locationMessage,
  onLocateMe,
}) => {
  const aqiTokens = getAqiVisualTokens(station.aqi);

  const pm25Level = station.pm25 <= 15 ? 'Бага' : station.pm25 <= 35 ? 'Дунд' : 'Өндөр';
  const pm25BadgeBg =
    station.pm25 <= 15
      ? 'bg-aqi-good/20'
      : station.pm25 <= 35
      ? 'bg-aqi-moderate/25'
      : 'bg-aqi-unhealthy/25';
  const pm25BarColor =
    station.pm25 <= 15 ? 'bg-aqi-good' : station.pm25 <= 35 ? 'bg-aqi-moderate' : 'bg-aqi-unhealthy';
  const pm25Width = `${Math.min(100, Math.max(15, Math.round((station.pm25 / 180) * 100)))}%`;

  const pm10Level = station.pm10 <= 30 ? 'Дунд' : station.pm10 <= 75 ? 'Дунд' : 'Өндөр';
  const pm10BadgeBg = station.pm10 <= 75 ? 'bg-aqi-moderate/25' : 'bg-aqi-sensitive/25';
  const pm10BarColor = station.pm10 <= 75 ? 'bg-aqi-moderate' : 'bg-aqi-sensitive';
  const pm10Width = `${Math.min(100, Math.max(20, Math.round((station.pm10 / 230) * 100)))}%`;

  const tempWidth = `${Math.min(100, Math.max(20, Math.round(((25 + station.temp) / 40) * 100)))}%`;
  const windWidth = `${Math.min(100, Math.max(18, Math.round((station.wind / 8) * 100)))}%`;

  return (
    <>
      {/* Header */}
      <header className="px-4 pt-6 pb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenStationPicker}
          className="flex flex-col text-left rounded-xl px-1.5 py-1 -ml-1.5 hover:bg-white/40 transition-colors min-w-0"
          aria-label="Станц солих"
        >
          <div className="flex items-center gap-1.5">
            <Icon name="location_on" className="text-[18px] text-light-primary shrink-0" />
            <h1 className="text-[20px] font-semibold leading-tight text-light-on-surface truncate">
              Улаанбаатар
            </h1>
            <Icon name="expand_more" className="text-[18px] text-light-on-surface-variant shrink-0" />
          </div>
          <span className="text-[12px] font-medium text-light-on-surface-variant pl-6 tabular-nums truncate">
            {station.name} • {formatTimeHHMM(updatedAt)}
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <InstallAppButton variant="mobile" />
          <button
            type="button"
            onClick={onLocateMe}
            disabled={isLocating}
            aria-label="Миний байршил"
            className="h-9 px-2.5 rounded-full bg-white/90 border border-light-outline-variant flex items-center gap-1 text-[12px] font-medium text-light-primary hover:bg-white transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Icon
              name={isLocating ? 'sync' : 'my_location'}
              className={`text-[16px] ${isLocating ? 'animate-spin' : ''}`}
            />
            <span className="hidden sm:inline">Миний байршил</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Шинэчлэх"
            className="w-9 h-9 rounded-full bg-white/90 border border-light-outline-variant flex items-center justify-center text-light-primary hover:bg-white transition-colors disabled:opacity-50"
          >
            <Icon name="refresh" className={`text-[18px] ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onChangeAirMode(airMode === 'clean' ? 'smog' : 'clean')}
            className="text-[12px] font-medium bg-white border border-light-outline-variant px-3 py-1.5 rounded-full text-light-primary whitespace-nowrap shrink-0 hover:bg-light-surface-container-low transition-colors"
          >
            {airMode === 'clean' ? 'Цэвэрхэн Цэнхэр' : 'Утаатай горим'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-3 flex flex-col gap-3.5 max-w-2xl mx-auto w-full">
        {locationMessage && (
          <p className="text-[12px] font-medium text-light-on-surface-variant px-1 -mb-1">
            {locationMessage}
          </p>
        )}
        {/* Hero AQI Ring */}
        <section className="flex flex-col items-center py-2">
          <div
            className={`w-36 h-36 rounded-full bg-white border-[6px] ${aqiTokens.borderClass} flex flex-col items-center justify-center gap-1 transition-colors duration-200`}
          >
            <span className="text-[12px] font-medium text-light-on-surface-variant">AQI</span>
            <span className="text-[56px] font-extralight leading-none tabular-nums text-light-on-surface">
              {station.aqi}
            </span>
            <span
              className={`text-[12px] font-semibold ${aqiTokens.bgClass}/25 text-light-on-surface px-3 py-0.5 rounded-full`}
            >
              {station.level}
            </span>
          </div>
        </section>

        {/* Multi-Color 2x2 Metric Cards */}
        <section className="grid grid-cols-2 gap-2.5">
          <article className="bg-white border border-light-outline-variant rounded-2xl p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 text-light-on-surface-variant">
                <Icon name="blur_on" className="text-[16px] text-aqi-good" />
                <span className="text-[12px] font-medium">PM2.5</span>
              </div>
              <span
                className={`text-[11px] font-semibold text-light-on-surface ${pm25BadgeBg} px-2 py-0.5 rounded-full whitespace-nowrap`}
              >
                {pm25Level}
              </span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-[26px] font-light tabular-nums text-light-on-surface">
                {station.pm25}
              </span>
              <span className="text-[12px] text-light-on-surface-variant">мкг/м³</span>
            </div>
            <div className="h-1.5 w-full bg-canvas-mid rounded-full overflow-hidden">
              <div
                className={`h-full ${pm25BarColor} rounded-full transition-all duration-300`}
                style={{ width: pm25Width }}
              />
            </div>
          </article>

          <article className="bg-white border border-light-outline-variant rounded-2xl p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 text-light-on-surface-variant">
                <Icon name="grain" className="text-[16px] text-aqi-moderate" />
                <span className="text-[12px] font-medium">PM10</span>
              </div>
              <span
                className={`text-[11px] font-semibold text-light-on-surface ${pm10BadgeBg} px-2 py-0.5 rounded-full whitespace-nowrap`}
              >
                {pm10Level}
              </span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-[26px] font-light tabular-nums text-light-on-surface">
                {station.pm10}
              </span>
              <span className="text-[12px] text-light-on-surface-variant">мкг/м³</span>
            </div>
            <div className="h-1.5 w-full bg-canvas-mid rounded-full overflow-hidden">
              <div
                className={`h-full ${pm10BarColor} rounded-full transition-all duration-300`}
                style={{ width: pm10Width }}
              />
            </div>
          </article>

          <article className="bg-white border border-light-outline-variant rounded-2xl p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-light-on-surface-variant">
                <Icon name="thermostat" className="text-[16px] text-light-primary" />
                <span className="text-[12px] font-medium">Дулаан</span>
              </div>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-[26px] font-light tabular-nums text-light-on-surface">
                {station.temp}°C
              </span>
            </div>
            <div className="h-1.5 w-full bg-canvas-mid rounded-full overflow-hidden">
              <div
                className="h-full bg-light-primary rounded-full transition-all duration-300"
                style={{ width: tempWidth }}
              />
            </div>
          </article>

          <article className="bg-white border border-light-outline-variant rounded-2xl p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-light-on-surface-variant">
                <Icon name="air" className="text-[16px] text-aqi-very-unhealthy" />
                <span className="text-[12px] font-medium">Салхи</span>
              </div>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-[26px] font-light tabular-nums text-light-on-surface">
                {station.wind}
              </span>
              <span className="text-[12px] text-light-on-surface-variant">м/с</span>
            </div>
            <div className="h-1.5 w-full bg-canvas-mid rounded-full overflow-hidden">
              <div
                className="h-full bg-aqi-very-unhealthy rounded-full transition-all duration-300"
                style={{ width: windWidth }}
              />
            </div>
          </article>
        </section>

        {/* 6-Color Scale */}
        <AqiScaleBar range={station.range} markerLeft={station.markerLeft} showLabels />

        {/* 24-hour Average AQI Mini Chart */}
        <AqiHistoryChart
          history={history}
          avgAqi={avgAqi}
          cityLevel={cityLevel}
          isLoading={isLoading}
        />

        {/* Per-station AI Insight Card */}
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

export const MapScreen: React.FC<SharedScreenProps> = ({
  station,
  stations,
  cleanest3,
  dirtiest3,
  updatedAt,
  uxGroup,
  onSelectStation,
  onChangeUxGroup,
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
      <header className="px-4 pt-6 pb-2 flex items-center justify-between gap-2">
        <div className="flex flex-col min-w-0">
          <h1 className="text-[20px] font-semibold leading-tight text-light-on-surface">
            Газрын зураг
          </h1>
          <span className="text-[12px] font-medium text-light-on-surface-variant tabular-nums truncate">
            {station.name} • AQI {station.aqi} ({station.level})
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onLocateMe}
            disabled={isLocating}
            className="text-[12px] font-medium text-light-primary bg-white/90 hover:bg-white px-3 py-1 rounded-full border border-light-outline-variant/60 flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
          >
            <Icon
              name={isLocating ? 'sync' : 'my_location'}
              className={`text-[15px] ${isLocating ? 'animate-spin' : ''}`}
            />
            <span>Миний байршил</span>
          </button>
          <span className="text-[12px] font-medium tabular-nums text-light-on-surface bg-white/80 px-3 py-1 rounded-full border border-light-outline-variant/60 shrink-0">
            {formatTimeHHMM(updatedAt)}
          </span>
        </div>
      </header>

      <main className="flex-1 px-4 py-2 flex flex-col gap-3 max-w-3xl mx-auto w-full">
        {locationMessage && (
          <p className="text-[12px] font-medium text-light-on-surface-variant px-1 -mb-1">
            {locationMessage}
          </p>
        )}
        {/* UX Group Filter Bar */}
        <div
          role="group"
          aria-label="Хэрэглэгчийн бүлэг"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {UX_GROUPS.map((grp) => {
            const active = uxGroup === grp.id;
            return (
              <button
                key={grp.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeUxGroup(grp.id)}
                className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-light-primary text-white'
                    : 'bg-white/90 text-light-on-surface border border-light-outline-variant/60 hover:bg-white'
                }`}
              >
                {grp.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Real Google Maps (Silver Style) with Station AQI Dots */}
        <UlaanbaatarMap
          stations={stations}
          selectedStationId={station.id}
          onSelectStation={onSelectStation}
          heightClass="h-80"
        />

        {/* Per-station AI Insight Card (updates when clicking any map pin) */}
        <AiInsightCard
          station={station}
          insight={insight}
          isLoading={insightLoading}
          error={insightError}
          onRetry={onRetryInsight}
        />

        {/* Cleanest 3 / Dirtiest 3 Stations */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="text-[16px] font-semibold text-light-on-surface">
              {rankingTab === 'cleanest' ? 'Хамгийн цэвэр 3 станц' : 'Хамгийн бохир 3 станц'}
            </h2>
            <div
              role="tablist"
              aria-label="Станцын эрэмбэ"
              className="inline-flex items-center gap-1 bg-white/70 p-0.5 rounded-full border border-light-outline-variant/60 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={rankingTab === 'cleanest'}
                onClick={() => setRankingTab('cleanest')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors ${
                  rankingTab === 'cleanest'
                    ? 'bg-light-primary text-white'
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
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors ${
                  rankingTab === 'dirtiest'
                    ? 'bg-light-primary text-white'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Бохир 3
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {displayedStations.map((rankedStation, index) => {
              const tokens = getAqiVisualTokens(rankedStation.aqi);
              const isSelected = rankedStation.id === station.id;
              return (
                <button
                  key={rankedStation.id}
                  type="button"
                  onClick={() => onSelectStation(rankedStation)}
                  className={`w-full text-left bg-white/95 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border transition-colors ${
                    isSelected
                      ? 'border-light-primary'
                      : 'border-light-outline-variant/70 hover:bg-white'
                  }`}
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <h3 className="text-[16px] font-semibold text-light-on-surface truncate">
                      {index + 1}. {rankedStation.name}
                    </h3>
                    <p className="text-[12px] font-medium text-light-on-surface-variant truncate">
                      {rankedStation.district} • {rankedStation.level}
                    </p>
                  </div>
                  <span
                    className={`text-[14px] font-medium tabular-nums ${tokens.bgClass} ${tokens.textClass} px-3 py-1 rounded-full shrink-0`}
                  >
                    {rankedStation.aqi}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </>
  );
};

export const AdviceScreen: React.FC<SharedScreenProps> = ({
  station,
  airMode,
  uxGroup,
  onChangeAirMode,
  onChangeUxGroup,
  insight,
  insightLoading,
  insightError,
  onRetryInsight,
}) => {
  const activeGroupLabel = UX_GROUPS.find((g) => g.id === uxGroup)?.label ?? 'Энгийн';
  const displayAqi =
    airMode === 'clean'
      ? station.mode === 'clean'
        ? station.aqi
        : 42
      : station.mode === 'smog'
      ? station.aqi
      : 218;
  const content = ADVICE_CONTENT[airMode][uxGroup];

  const vulnerableButtons: { id: UxGroupId; label: string; icon: string }[] = [
    { id: 'child', label: 'Хүүхэд', icon: 'child_care' },
    { id: 'elderly', label: 'Ахмад настан', icon: 'elderly' },
    { id: 'pregnant', label: 'Жирэмсэн эх', icon: 'pregnant_woman' },
    { id: 'respiratory', label: 'Амьсгалын өвчтэй', icon: 'pulmonology' },
  ];

  return (
    <>
      <header className="px-4 pt-6 pb-2 flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <h1 className="text-[20px] font-semibold leading-tight text-light-on-surface">
            Зөвлөгөө
          </h1>
          <span className="text-[12px] font-medium text-light-on-surface-variant tabular-nums">
            {activeGroupLabel} • AQI {displayAqi}
          </span>
        </div>
        <div
          role="tablist"
          aria-label="Агаарын төлөв"
          className="inline-flex items-center gap-1 bg-white/40 p-1 rounded-full border border-white/60 shrink-0"
        >
          <button
            role="tab"
            type="button"
            aria-selected={airMode === 'clean'}
            onClick={() => onChangeAirMode('clean')}
            className={`px-3 py-1 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors duration-150 ${
              airMode === 'clean' ? 'bg-white text-light-on-surface' : 'text-light-on-surface'
            }`}
          >
            Цэвэр
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={airMode === 'smog'}
            onClick={() => onChangeAirMode('smog')}
            className={`px-3 py-1 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors duration-150 ${
              airMode === 'smog' ? 'bg-white text-light-on-surface' : 'text-light-on-surface'
            }`}
          >
            Утаатай
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 py-3 flex flex-col gap-4 max-w-3xl mx-auto w-full">
        {/* Per-station AI Insight Card */}
        <AiInsightCard
          station={station}
          insight={insight}
          isLoading={insightLoading}
          error={insightError}
          onRetry={onRetryInsight}
        />

        {/* Numbered 3 Advice Cards */}
        <section className="flex flex-col gap-2">
          {content.items.map((item) => (
            <article
              key={item.title}
              className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex items-center gap-3"
            >
              <div
                className={`w-10 h-10 rounded-lg ${item.tintClass} flex items-center justify-center shrink-0`}
              >
                <Icon name={item.icon} className="text-[20px] text-light-on-surface" />
              </div>
              <div className="flex flex-col gap-0.5">
                <h2 className="text-[16px] font-semibold text-light-on-surface">{item.title}</h2>
                <p className="text-[14px] text-light-on-surface-variant leading-snug">
                  {item.description}
                </p>
              </div>
            </article>
          ))}
        </section>

        {/* "Үгүй бол:" 1 line */}
        <section className="bg-white/95 border border-light-outline-variant/70 rounded-2xl px-4 py-3 flex items-center gap-2">
          <span className="text-[15px] font-semibold text-light-primary shrink-0">Үгүй бол:</span>
          <span className="text-[14px] text-light-on-surface">{content.fallback}</span>
        </section>

        {/* Vulnerable Groups */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[16px] font-semibold text-light-on-surface">Илүү аюултай бүлэг</h2>
            <button
              type="button"
              onClick={() => onChangeUxGroup('general')}
              className={`text-[12px] font-medium px-2 py-1 rounded-lg transition-colors ${
                uxGroup === 'general'
                  ? 'text-light-primary underline underline-offset-4'
                  : 'text-light-primary hover:bg-white/60'
              }`}
            >
              Энгийн
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 items-stretch">
            {vulnerableButtons.map((btn) => {
              const active = uxGroup === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeUxGroup(btn.id)}
                  className={`bg-white/95 border rounded-2xl p-3 flex items-center gap-2 h-full text-left transition-colors duration-150 ${
                    active
                      ? 'border-light-primary bg-white'
                      : 'border-light-outline-variant/70 hover:bg-white'
                  }`}
                >
                  <Icon name={btn.icon} className="text-[20px] text-light-primary shrink-0" />
                  <span className="text-[12px] font-medium text-light-on-surface">{btn.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </>
  );
};

export const ProductsScreen: React.FC<SharedScreenProps> = ({
  airMode,
  uxGroup,
  onChangeAirMode,
  onChangeUxGroup,
  onOpenProduct,
}) => {
  const highlightedIds = PRODUCT_HIGHLIGHTS[airMode][uxGroup];

  return (
    <>
      <header className="px-4 pt-6 pb-2 flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <h1 className="text-[20px] font-semibold leading-tight text-light-on-surface">
            Санал болгож буй бараа
          </h1>
          <span className="text-[12px] font-medium text-light-on-surface-variant">
            Агаарын бохирдлоос хамгаалах
          </span>
        </div>
        <div
          role="tablist"
          aria-label="Агаарын төлөв"
          className="inline-flex items-center gap-1 bg-white/40 p-1 rounded-full border border-white/60 shrink-0"
        >
          <button
            role="tab"
            type="button"
            aria-selected={airMode === 'clean'}
            onClick={() => onChangeAirMode('clean')}
            className={`px-3 py-1 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors duration-150 ${
              airMode === 'clean' ? 'bg-white text-light-on-surface' : 'text-light-on-surface'
            }`}
          >
            Цэвэр
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={airMode === 'smog'}
            onClick={() => onChangeAirMode('smog')}
            className={`px-3 py-1 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors duration-150 ${
              airMode === 'smog' ? 'bg-white text-light-on-surface' : 'text-light-on-surface'
            }`}
          >
            Утаатай
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 py-3 flex flex-col gap-3 max-w-3xl mx-auto w-full">
        {/* UX Group Selector */}
        <div
          role="group"
          aria-label="Хэрэглэгчийн бүлэг"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {UX_GROUPS.map((grp) => {
            const active = uxGroup === grp.id;
            return (
              <button
                key={grp.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeUxGroup(grp.id)}
                className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-light-primary text-white'
                    : 'bg-white/90 text-light-on-surface border border-light-outline-variant/60 hover:bg-white'
                }`}
              >
                {grp.productAllLabel ?? grp.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Recommendation Summary */}
        <div className="bg-white/95 border border-light-outline-variant/70 rounded-2xl px-4 py-2.5 flex items-center gap-2.5">
          <Icon name="recommend" className="text-[18px] text-light-primary shrink-0" />
          <p className="text-[14px] text-light-on-surface-variant leading-snug">
            {PRODUCT_UX_NOTES[airMode][uxGroup]}
          </p>
        </div>

        {/* 3 Product Cards */}
        <div className="flex flex-col gap-3">
          {PRODUCTS.map((product) => {
            const isHighlighted = highlightedIds.includes(product.id);
            return (
              <button
                key={product.id}
                type="button"
                onClick={() => onOpenProduct(product)}
                className={`w-full text-left bg-white/95 border rounded-2xl p-4 flex items-center gap-4 transition-colors duration-150 hover:bg-white ${
                  isHighlighted ? 'border-light-primary bg-white' : 'border-light-outline-variant/70'
                }`}
              >
                <ProductImage
                  src={product.image}
                  fallbackSrc={product.fallbackImage}
                  alt={product.name}
                  className="w-20 h-20 rounded-lg object-cover shrink-0 border border-light-outline-variant/50"
                />
                <div className="flex-1 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[16px] font-semibold text-light-on-surface">
                      {product.name}
                    </h2>
                    <span
                      className={`text-[12px] font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                        isHighlighted
                          ? 'bg-light-primary text-white'
                          : 'bg-light-surface-container-low text-light-on-surface-variant'
                      }`}
                    >
                      {isHighlighted ? 'Зөвлөмж' : product.defaultTag}
                    </span>
                  </div>
                  <p className="text-[14px] text-light-on-surface-variant">{product.description}</p>
                  <span className="text-[16px] font-semibold tabular-nums text-light-primary">
                    {product.price}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </>
  );
};
