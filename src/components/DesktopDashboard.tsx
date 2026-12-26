import React, { useMemo, useState } from 'react';
import {
  ADVICE_CONTENT,
  AirMode,
  DesktopView,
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

interface DesktopDashboardProps {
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
  errorMessage: string | null;
  airMode: AirMode;
  uxGroup: UxGroupId;
  desktopView: DesktopView;
  onSelectStation: (station: StationData) => void;
  onChangeAirMode: (mode: AirMode) => void;
  onChangeUxGroup: (group: UxGroupId) => void;
  onChangeDesktopView: (view: DesktopView) => void;
  onOpenProduct: (product: ProductItem) => void;
  onOpenStationPicker: () => void;
  onRefresh: () => void;
  insight: InsightResponse | null;
  insightLoading: boolean;
  insightError: string | null;
  onRetryInsight: () => void;
  isLocating: boolean;
  locationMessage: string | null;
  onLocateMe: () => void;
}

type SidebarSort = 'cleanest' | 'dirtiest';

export const DesktopDashboard: React.FC<DesktopDashboardProps> = ({
  station,
  stations,
  cleanest3,
  dirtiest3,
  avgAqi,
  cityLevel,
  updatedAt,
  weatherSource,
  history,
  isLoading,
  errorMessage,
  airMode,
  uxGroup,
  desktopView,
  onSelectStation,
  onChangeUxGroup,
  onChangeDesktopView,
  onOpenProduct,
  onRefresh,
  insight,
  insightLoading,
  insightError,
  onRetryInsight,
  isLocating,
  locationMessage,
  onLocateMe,
}) => {
  const [stationQuery, setStationQuery] = useState('');
  const [sidebarSort, setSidebarSort] = useState<SidebarSort>('cleanest');

  const {
    directions: liveDirections,
    nextRefreshMs,
    lastUpdatedAt: trafficUpdatedAt,
    isRefreshing: trafficRefreshing,
    trafficActivated,
    quotaExceeded,
  } = useTraffic();
  const aqiTokens = getAqiVisualTokens(station.aqi);
  const adviceData = ADVICE_CONTENT[airMode][uxGroup];
  const highlightedProducts = PRODUCT_HIGHLIGHTS[airMode][uxGroup];
  const activeUxLabel = UX_GROUPS.find((g) => g.id === uxGroup)?.label ?? 'Энгийн';

  const shellGradient =
    airMode === 'clean'
      ? 'from-sky-top via-sky-mid to-sky-bottom'
      : 'from-smog-top via-smog-mid to-smog-bottom';

  // Clear primary destinations
  const activeNavView: DesktopView = desktopView === 'today' ? 'dashboard' : desktopView;
  const viewNavItems: { id: DesktopView; label: string; icon: string }[] = [
    { id: 'dashboard', label: 'Тойм', icon: 'dashboard' },
    { id: 'map', label: 'Газрын зураг', icon: 'map' },
    { id: 'traffic', label: 'Замын түгжрэл', icon: 'traffic' },
    { id: 'advice', label: 'Зөвлөгөө', icon: 'health_and_safety' },
    { id: 'products', label: 'Хамгаалах хэрэгсэл', icon: 'shopping_bag' },
  ];

  const filteredStations = useMemo(() => {
    const trimmed = stationQuery.trim().toLowerCase();
    const list = trimmed
      ? stations.filter(
          (s) =>
            s.name.toLowerCase().includes(trimmed) ||
            s.district.toLowerCase().includes(trimmed)
        )
      : [...stations];
    list.sort((a, b) => (sidebarSort === 'cleanest' ? a.aqi - b.aqi : b.aqi - a.aqi));
    return list;
  }, [stations, stationQuery, sidebarSort]);

  const currentHeading =
    activeNavView === 'map'
      ? 'Газрын зураг'
      : activeNavView === 'traffic'
      ? 'Замын түгжрэл'
      : activeNavView === 'advice'
      ? 'Эрүүл мэндийн зөвлөгөө'
      : activeNavView === 'products'
      ? 'Хамгаалах хэрэгсэл'
      : station.name;

  const currentSubtitle =
    activeNavView === 'dashboard'
      ? `${station.district} · Шинэчилсэн ${formatTimeHHMM(updatedAt)}`
      : activeNavView === 'traffic'
      ? quotaExceeded
        ? 'Google Maps өдрийн хязгаарт хүрсэн тул автомат шинэчлэлт түр зогссон'
        : `Google Maps шууд · Шинэчилсэн ${formatTimeHHMM(trafficUpdatedAt)} · Дараагийнх ${formatCountdownMMSS(nextRefreshMs)}`
      : `${station.name} · Бохирдол ${station.aqi} · ${station.level}`;

  return (
    <div
      className={`min-h-screen flex flex-row bg-gradient-to-b ${shellGradient} transition-colors duration-200`}
    >
      {/* Left Sidebar: Brand + Primary Nav + Searchable Station List */}
      <aside className="w-[296px] shrink-0 h-screen sticky top-0 bg-white/95 border-r border-light-outline-variant p-5 flex flex-col gap-5 overflow-hidden">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Icon name="air" className="text-[22px] text-light-primary shrink-0" />
            <span className="text-[19px] font-semibold text-light-on-surface whitespace-nowrap">
              Агаар УБ
            </span>
          </div>
          <span className="text-[11px] font-medium text-light-on-surface-variant whitespace-nowrap truncate">
            {weatherSource || 'Улаанбаатар'}
          </span>
        </header>

        {/* Clean single-column navigation (Hick's Law & Jakob's Law) */}
        <nav aria-label="Үндсэн цэс" className="flex flex-col gap-1">
          {viewNavItems.map((item) => {
            const active = activeNavView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onChangeDesktopView(item.id)}
                className={`w-full min-h-[42px] px-3 rounded-xl text-[14px] flex items-center gap-2.5 whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-light-primary text-white font-medium'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface font-normal'
                }`}
              >
                <Icon name={item.icon} filled={active} className="text-[19px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <InstallAppButton variant="sidebar" />

        {/* Station Selector Section */}
        <div className="flex flex-col gap-2.5 flex-1 min-h-0 border-t border-light-outline-variant/70 pt-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-semibold text-light-on-surface">
              Станцууд
            </h2>
            <span className="text-[12px] text-light-on-surface-variant tabular-nums">
              {stations.length} байршил
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Icon
                name="search"
                className="text-[16px] text-light-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="search"
                value={stationQuery}
                onChange={(e) => setStationQuery(e.target.value)}
                placeholder="Хайх..."
                aria-label="Станц хайх"
                className="w-full h-9 pl-8 pr-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 text-[13px] text-light-on-surface placeholder:text-light-on-surface-variant/80 focus:bg-white focus:border-light-primary focus:outline-none transition-colors"
              />
            </div>
            <button
              type="button"
              onClick={onLocateMe}
              disabled={isLocating}
              aria-label="Миний байршлаар ойрын станц олох"
              title="Миний байршил"
              className="w-9 h-9 rounded-lg bg-light-surface-container-low hover:bg-light-primary-container text-light-primary flex items-center justify-center shrink-0 transition-colors disabled:opacity-50"
            >
              <Icon
                name={isLocating ? 'sync' : 'my_location'}
                className={`text-[17px] ${isLocating ? 'animate-spin' : ''}`}
              />
            </button>
          </div>

          {/* Sort Switcher */}
          <div
            role="group"
            aria-label="Эрэмбэ"
            className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-light-surface-container-low"
          >
            <button
              type="button"
              aria-pressed={sidebarSort === 'cleanest'}
              onClick={() => setSidebarSort('cleanest')}
              className={`h-7 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap ${
                sidebarSort === 'cleanest'
                  ? 'bg-white text-light-on-surface shadow-xs'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Цэвэр эхэнд
            </button>
            <button
              type="button"
              aria-pressed={sidebarSort === 'dirtiest'}
              onClick={() => setSidebarSort('dirtiest')}
              className={`h-7 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap ${
                sidebarSort === 'dirtiest'
                  ? 'bg-white text-light-on-surface shadow-xs'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Бохир эхэнд
            </button>
          </div>

          {locationMessage && (
            <p className="text-[11px] text-light-on-surface-variant px-0.5">{locationMessage}</p>
          )}

          {/* Hairline-separated Station Rows (No nested boxes!) */}
          <div className="flex flex-col divide-y divide-light-outline-variant/50 overflow-y-auto pr-0.5 -mx-1 px-1 flex-1 min-h-0">
            {filteredStations.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-light-on-surface-variant">
                Станц олдсонгүй
              </p>
            ) : (
              filteredStations.map((item) => {
                const tokens = getAqiVisualTokens(item.aqi);
                const isSelected = item.id === station.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectStation(item)}
                    aria-pressed={isSelected}
                    className={`w-full text-left px-2.5 py-2.5 flex items-center justify-between gap-2 transition-colors rounded-lg ${
                      isSelected
                        ? 'bg-light-primary/10'
                        : 'hover:bg-light-surface-container-low/80'
                    }`}
                  >
                    <div className="flex flex-col min-w-0">
                      <span
                        className={`text-[14px] truncate ${
                          isSelected
                            ? 'font-semibold text-light-primary'
                            : 'font-medium text-light-on-surface'
                        }`}
                      >
                        {item.name}
                      </span>
                      <span className="text-[12px] text-light-on-surface-variant truncate">
                        {item.district} · {item.level}
                      </span>
                    </div>
                    <span
                      className={`min-w-[44px] text-center text-[13px] font-semibold tabular-nums ${tokens.bgClass} ${tokens.textClass} px-2 py-0.5 rounded-md shrink-0`}
                    >
                      {item.aqi}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <a
          href="#/admin"
          className="pt-3 border-t border-light-outline-variant/70 flex items-center justify-between gap-2 text-[13px] font-medium text-light-on-surface-variant hover:text-light-primary transition-colors shrink-0"
        >
          <span className="flex items-center gap-2">
            <Icon name="admin_panel_settings" className="text-[18px]" />
            <span>Админ самбар</span>
          </span>
          <Icon name="chevron_right" className="text-[16px]" />
        </a>
      </aside>

      {/* Main Content Viewport */}
      <main className="flex-1 min-w-0 px-8 py-6 max-w-6xl mx-auto w-full flex flex-col gap-6">
        {/* Consistent Desktop Top Header Bar */}
        <header className="flex items-center justify-between gap-6 pb-3 border-b border-light-outline-variant/70">
          <div className="flex flex-col min-w-0">
            <h1 className="text-[24px] font-semibold tracking-tight text-light-on-surface truncate">
              {currentHeading}
            </h1>
            <p className="text-[13px] text-light-on-surface-variant tabular-nums truncate">
              {currentSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PushNotifyButton variant="desktop" />
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="min-h-[40px] px-4 rounded-xl bg-white/95 border border-light-outline-variant text-[13px] font-medium text-light-on-surface hover:bg-white flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Icon
                name="refresh"
                className={`text-[17px] text-light-primary ${isLoading ? 'animate-spin' : ''}`}
              />
              <span>{isLoading ? 'Шинэчилж байна...' : 'Шинэчлэх'}</span>
            </button>
          </div>
        </header>

        {errorMessage && (
          <div className="bg-white/95 border border-aqi-unhealthy/60 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-[13px] text-light-on-surface">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={onRefresh}
              className="min-h-[36px] px-3 rounded-lg text-[13px] font-semibold text-light-primary hover:bg-light-surface-container-low whitespace-nowrap"
            >
              Дахин оролдох
            </button>
          </div>
        )}

        {/* VIEW 1: OVERVIEW (Miller's Law: 3 clean, scannable tiers) */}
        {activeNavView === 'dashboard' && (
          <>
            {/* Tier 1: Single Focal Anchor AQI + Key Metrics + Scale */}
            <section className="grid grid-cols-12 gap-5 items-center">
              <div className="col-span-5 flex items-center gap-5">
                <div
                  className={`w-36 h-36 rounded-full bg-white border-[7px] ${aqiTokens.borderClass} flex flex-col items-center justify-center shrink-0 shadow-sm transition-colors duration-200`}
                >
                  <span className="text-[11px] font-semibold text-light-on-surface-variant leading-tight">
                    Бохирдлын тоо
                  </span>
                  <span className="text-[48px] font-light leading-none tabular-nums text-light-on-surface">
                    {station.aqi}
                  </span>
                  <span className="text-[13px] font-semibold text-light-on-surface pt-0.5">
                    {station.level}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5 min-w-0">
                  <span className="text-[12px] font-medium text-light-on-surface-variant">
                    Өнөөдрийн дүгнэлт
                  </span>
                  <p className="text-[15px] font-medium text-light-on-surface leading-snug max-w-[28ch]">
                    {TODAY_SINGLE_ADVICE[airMode]}
                  </p>
                  <p className="text-[12px] text-light-on-surface-variant leading-snug max-w-[30ch]">
                    Тоо бага байвал цэвэр, өндөр байх тусам агаар муу байдаг.
                  </p>
                </div>
              </div>

              <div className="col-span-7 flex flex-col gap-3">
                <div className="grid grid-cols-4 gap-3">
                  <article className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-3.5 flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-light-on-surface-variant">
                      PM2.5
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-[22px] font-semibold tabular-nums text-light-on-surface">
                        {station.pm25}
                      </span>
                      <span className="text-[11px] text-light-on-surface-variant">мкг/м³</span>
                    </div>
                  </article>

                  <article className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-3.5 flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-light-on-surface-variant">
                      PM10
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-[22px] font-semibold tabular-nums text-light-on-surface">
                        {station.pm10}
                      </span>
                      <span className="text-[11px] text-light-on-surface-variant">мкг/м³</span>
                    </div>
                  </article>

                  <article className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-3.5 flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-light-on-surface-variant">
                      Дулаан
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[22px] font-semibold tabular-nums text-light-on-surface">
                        {formatTemperature(station.temp)}
                      </span>
                    </div>
                    {typeof station.feelsLike === 'number' && (
                      <span className="text-[11px] text-light-on-surface-variant tabular-nums">
                        Мэдр. {formatTemperature(station.feelsLike)}
                      </span>
                    )}
                  </article>

                  <article className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-3.5 flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-light-on-surface-variant">
                      Салхи
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-[22px] font-semibold tabular-nums text-light-on-surface">
                        {formatWind(station.wind)}
                      </span>
                      <span className="text-[11px] text-light-on-surface-variant">м/с</span>
                    </div>
                    {typeof station.humidity === 'number' && (
                      <span className="text-[11px] text-light-on-surface-variant tabular-nums">
                        Чийг {station.humidity}%
                      </span>
                    )}
                  </article>
                </div>

                <AqiScaleBar
                  range={station.range}
                  markerLeft={station.markerLeft}
                  level={station.level}
                  showLabels
                  className="!p-3.5"
                />
              </div>
            </section>

            {/* Tier 2: Spatial Map (8 col) + 24h Trend & AI Insight (4 col) */}
            <section className="grid grid-cols-12 gap-5 items-stretch">
              <article className="col-span-7 xl:col-span-8 bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[16px] font-semibold text-light-on-surface">
                    Улаанбаатарын станцууд
                  </h2>
                  <button
                    type="button"
                    onClick={() => onChangeDesktopView('map')}
                    className="text-[13px] font-medium text-light-primary hover:underline whitespace-nowrap"
                  >
                    Бүтэн зураг
                  </button>
                </div>

                <UlaanbaatarMap
                  stations={stations}
                  selectedStationId={station.id}
                  onSelectStation={onSelectStation}
                  className="flex-1 min-h-0"
                  heightClass="flex-1 min-h-[340px]"
                  compactMarkers
                />

                {/* Interactive quick-jump stations (Cleanest & Dirtiest) */}
                <div className="grid grid-cols-2 gap-4 pt-1 border-t border-light-outline-variant/50 text-[12px]">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-light-on-surface-variant font-medium">Цэвэр:</span>
                    {cleanest3.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectStation(s)}
                        className={`tabular-nums hover:text-light-primary transition-colors ${
                          s.id === station.id
                            ? 'font-semibold text-light-primary underline underline-offset-2'
                            : 'text-light-on-surface'
                        }`}
                      >
                        {s.name} ({s.aqi})
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-light-on-surface-variant font-medium">Бохир:</span>
                    {dirtiest3.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectStation(s)}
                        className={`tabular-nums hover:text-light-primary transition-colors ${
                          s.id === station.id
                            ? 'font-semibold text-light-primary underline underline-offset-2'
                            : 'text-light-on-surface'
                        }`}
                      >
                        {s.name} ({s.aqi})
                      </button>
                    ))}
                  </div>
                </div>
              </article>

              <div className="col-span-5 xl:col-span-4 flex flex-col gap-5">
                <AqiHistoryChart
                  history={history}
                  avgAqi={avgAqi}
                  cityLevel={cityLevel}
                  isLoading={isLoading}
                />
                <AiInsightCard
                  station={station}
                  insight={insight}
                  isLoading={insightLoading}
                  error={insightError}
                  onRetry={onRetryInsight}
                  className="flex-1"
                />
              </div>
            </section>

            {/* Tier 3: Personalized Advice + Protective Products side by side (Law of Proximity) */}
            <section className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-6 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col">
                  <h2 className="text-[18px] font-semibold text-light-on-surface">
                    Зөвлөгөө ба хамгаалалт
                  </h2>
                  <p className="text-[13px] text-light-on-surface-variant">
                    {activeUxLabel} · {station.name} станцын одоогийн төлөвт тохируулав
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Хэрэглэгчийн бүлэг"
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-light-surface-container-low"
                >
                  {UX_GROUPS.map((grp) => {
                    const active = uxGroup === grp.id;
                    return (
                      <button
                        key={grp.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeUxGroup(grp.id)}
                        className={`min-h-[34px] px-3 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors duration-150 ${
                          active
                            ? 'bg-white text-light-on-surface shadow-xs'
                            : 'text-light-on-surface-variant hover:text-light-on-surface'
                        }`}
                      >
                        {grp.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Actionable Steps separated cleanly without nested boxes */}
              <div className="grid grid-cols-3 gap-5 border-t border-light-outline-variant/60 pt-5">
                {adviceData.items.map((item) => (
                  <div key={item.title} className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl ${item.tintClass} flex items-center justify-center shrink-0`}
                    >
                      <Icon name={item.icon} className="text-[20px] text-light-on-surface" />
                    </div>
                    <div className="flex flex-col gap-1 min-w-0">
                      <h3 className="text-[15px] font-semibold text-light-on-surface">
                        {item.title}
                      </h3>
                      <p className="text-[13px] text-light-on-surface-variant leading-snug">
                        {item.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-baseline gap-2 text-[14px] border-t border-light-outline-variant/60 pt-4">
                <span className="font-semibold text-light-primary shrink-0">Үгүй бол:</span>
                <span className="text-light-on-surface">{adviceData.fallback}</span>
              </div>

              {/* Recommended Protective Products inline below advice */}
              <div className="grid grid-cols-3 gap-4 border-t border-light-outline-variant/60 pt-5">
                {PRODUCTS.map((product) => {
                  const isHighlighted = highlightedProducts.includes(product.id);
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className={`text-left flex items-center gap-3 p-3 rounded-xl border transition-colors duration-150 ${
                        isHighlighted
                          ? 'bg-light-primary/5 border-light-primary'
                          : 'bg-white border-light-outline-variant/60 hover:bg-light-surface-container-low/60'
                      }`}
                    >
                      <ProductImage
                        src={product.image}
                        fallbackSrc={product.fallbackImage}
                        alt={product.name}
                        className="w-16 h-16 rounded-lg object-cover shrink-0 border border-light-outline-variant/40"
                      />
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[14px] font-semibold text-light-on-surface truncate">
                          {product.name}
                        </span>
                        <span className="text-[12px] text-light-on-surface-variant truncate">
                          {product.defaultTag}
                          {isHighlighted ? ' · Зөвлөсөн' : ''}
                        </span>
                        <span className="text-[14px] font-semibold tabular-nums text-light-primary">
                          {product.price}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Live Google Maps Directional Traffic Strip */}
            <footer className="bg-white/90 border border-light-outline-variant/70 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
              <div className="flex items-center gap-2 text-light-on-surface-variant">
                <Icon name="directions_car" className="text-[18px] text-light-primary shrink-0" />
                <span className="font-semibold text-light-on-surface">Замын түгжрэл:</span>
                <span className="tabular-nums text-[12px]">
                  {quotaExceeded
                    ? 'Google Maps өдрийн хязгаарт хүрсэн'
                    : trafficRefreshing
                    ? 'Шинэчилж байна...'
                    : trafficActivated
                    ? `Дараагийн шинэчлэлт ${formatCountdownMMSS(nextRefreshMs)}`
                    : 'Шууд түгжрэл болон 4 чиглэлийн хугацааг шалгах'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                {trafficActivated &&
                  !quotaExceeded &&
                  liveDirections.map((dir) => (
                    <span key={dir.direction} className="text-light-on-surface">
                      {dir.directionLabel} ({dir.destinationName}){' '}
                      {dir.status === 'ready' ? (
                        <>
                          <strong>{dir.durationMinutes} мин</strong> ·{' '}
                          <span className={SEVERITY_STYLES[dir.severity].textClass}>
                            {dir.severityLabel}
                          </span>
                        </>
                      ) : (
                        <span className="text-light-on-surface-variant">...</span>
                      )}
                    </span>
                  ))}
                <button
                  type="button"
                  onClick={() => onChangeDesktopView('traffic')}
                  className="font-semibold text-light-primary hover:underline whitespace-nowrap"
                >
                  {trafficActivated ? 'Дэлгэрэнгүй' : 'Шалгах'}
                </button>
              </div>
            </footer>
          </>
        )}

        {/* VIEW: LIVE GOOGLE MAPS TRAFFIC & DIRECTIONAL ETA */}
        {activeNavView === 'traffic' && (
          <TrafficPanel
            stations={stations}
            selectedStationId={station.id}
            onSelectStation={onSelectStation}
          />
        )}

        {/* VIEW 2: FULL DESKTOP MAP */}
        {activeNavView === 'map' && (
          <div className="grid grid-cols-12 gap-5 items-start">
            <div className="col-span-8 flex flex-col gap-4">
              <UlaanbaatarMap
                stations={stations}
                selectedStationId={station.id}
                onSelectStation={onSelectStation}
                heightClass="h-[520px]"
              />
              <div className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-3">
                <div
                  role="group"
                  aria-label="Хэрэглэгчийн бүлэг"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {UX_GROUPS.map((grp) => {
                    const active = uxGroup === grp.id;
                    return (
                      <button
                        key={grp.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeUxGroup(grp.id)}
                        className={`min-h-[36px] px-3.5 rounded-xl text-[13px] font-medium transition-colors ${
                          active
                            ? 'bg-light-primary text-white'
                            : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                        }`}
                      >
                        {grp.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[14px] text-light-on-surface border-t border-light-outline-variant/50 pt-3">
                  {MAP_GROUP_ADVICE[airMode][uxGroup]}
                </p>
              </div>
            </div>

            <div className="col-span-4 flex flex-col gap-4">
              <AiInsightCard
                station={station}
                insight={insight}
                isLoading={insightLoading}
                error={insightError}
                onRetry={onRetryInsight}
              />

              <section className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-3">
                <h2 className="text-[15px] font-semibold text-light-on-surface">
                  Хамгийн цэвэр 3
                </h2>
                <div className="flex flex-col divide-y divide-light-outline-variant/50">
                  {cleanest3.map((s, idx) => {
                    const tokens = getAqiVisualTokens(s.aqi);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectStation(s)}
                        className="py-2.5 flex items-center justify-between gap-2 text-left hover:text-light-primary transition-colors"
                      >
                        <span className="text-[14px] font-medium truncate">
                          {idx + 1}. {s.name}
                        </span>
                        <span
                          className={`min-w-[42px] text-center text-[13px] font-semibold tabular-nums px-2 py-0.5 rounded-md ${tokens.bgClass} ${tokens.textClass}`}
                        >
                          {s.aqi}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-3">
                <h2 className="text-[15px] font-semibold text-light-on-surface">
                  Хамгийн бохир 3
                </h2>
                <div className="flex flex-col divide-y divide-light-outline-variant/50">
                  {dirtiest3.map((s, idx) => {
                    const tokens = getAqiVisualTokens(s.aqi);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectStation(s)}
                        className="py-2.5 flex items-center justify-between gap-2 text-left hover:text-light-primary transition-colors"
                      >
                        <span className="text-[14px] font-medium truncate">
                          {idx + 1}. {s.name}
                        </span>
                        <span
                          className={`min-w-[42px] text-center text-[13px] font-semibold tabular-nums px-2 py-0.5 rounded-md ${tokens.bgClass} ${tokens.textClass}`}
                        >
                          {s.aqi}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* VIEW 3: FULL DESKTOP ADVICE */}
        {activeNavView === 'advice' && (
          <div className="flex flex-col gap-5">
            <div
              role="group"
              aria-label="Хэрэглэгчийн бүлэг"
              className="inline-flex flex-wrap items-center gap-1.5"
            >
              {UX_GROUPS.map((grp) => {
                const active = uxGroup === grp.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeUxGroup(grp.id)}
                    className={`min-h-[40px] px-4 rounded-xl text-[13px] font-medium transition-colors ${
                      active
                        ? 'bg-light-primary text-white'
                        : 'bg-white/95 border border-light-outline-variant/70 text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {grp.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-12 gap-5 items-stretch">
              <section className="col-span-7 bg-white/95 border border-light-outline-variant/70 rounded-2xl p-6 flex flex-col gap-5">
                <h2 className="text-[18px] font-semibold text-light-on-surface">
                  {activeUxLabel} — хийх алхмууд
                </h2>
                <div className="flex flex-col divide-y divide-light-outline-variant/60">
                  {adviceData.items.map((item) => (
                    <div key={item.title} className="py-4 first:pt-0 last:pb-0 flex items-start gap-4">
                      <div
                        className={`w-11 h-11 rounded-xl ${item.tintClass} flex items-center justify-center shrink-0`}
                      >
                        <Icon name={item.icon} className="text-[22px] text-light-on-surface" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <h3 className="text-[16px] font-semibold text-light-on-surface">
                          {item.title}
                        </h3>
                        <p className="text-[14px] text-light-on-surface-variant leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="border-t border-light-outline-variant/60 pt-4 flex items-baseline gap-2 text-[14px]">
                  <span className="font-semibold text-light-primary shrink-0">Үгүй бол:</span>
                  <span className="text-light-on-surface">{adviceData.fallback}</span>
                </div>
              </section>

              <div className="col-span-5 flex flex-col gap-5">
                <AiInsightCard
                  station={station}
                  insight={insight}
                  isLoading={insightLoading}
                  error={insightError}
                  onRetry={onRetryInsight}
                  className="flex-1"
                />
                <AqiScaleBar
                  range={station.range}
                  markerLeft={station.markerLeft}
                  level={station.level}
                  showLabels
                />
              </div>
            </div>
          </div>
        )}

        {/* VIEW 4: FULL DESKTOP PRODUCTS */}
        {activeNavView === 'products' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div
                role="group"
                aria-label="Хэрэглэгчийн бүлэг"
                className="inline-flex flex-wrap items-center gap-1.5"
              >
                {UX_GROUPS.map((grp) => {
                  const active = uxGroup === grp.id;
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeUxGroup(grp.id)}
                      className={`min-h-[40px] px-4 rounded-xl text-[13px] font-medium transition-colors ${
                        active
                          ? 'bg-light-primary text-white'
                          : 'bg-white/95 border border-light-outline-variant/70 text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      {grp.productAllLabel ?? grp.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[14px] text-light-on-surface-variant max-w-[44ch]">
                {PRODUCT_UX_NOTES[airMode][uxGroup]}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-5 items-stretch">
              {PRODUCTS.map((product) => {
                const isHighlighted = highlightedProducts.includes(product.id);
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => onOpenProduct(product)}
                    className={`text-left bg-white/95 border rounded-2xl p-5 flex flex-col gap-4 transition-colors duration-150 hover:bg-white ${
                      isHighlighted ? 'border-light-primary' : 'border-light-outline-variant/70'
                    }`}
                  >
                    <ProductImage
                      src={product.image}
                      fallbackSrc={product.fallbackImage}
                      alt={product.name}
                      className="w-full aspect-[4/3] rounded-xl object-cover border border-light-outline-variant/40"
                    />
                    <div className="flex flex-col gap-1.5 flex-1">
                      <p className="text-[12px] font-medium text-light-on-surface-variant">
                        {product.defaultTag}
                        {isHighlighted ? (
                          <>
                            {' · '}
                            <span className="text-light-primary font-semibold">
                              Энэ нөхцөлд зөвлөсөн
                            </span>
                          </>
                        ) : null}
                      </p>
                      <h2 className="text-[17px] font-semibold text-light-on-surface">
                        {product.name}
                      </h2>
                      <p className="text-[13px] text-light-on-surface-variant leading-snug">
                        {product.description}
                      </p>
                      <span className="mt-auto pt-2 text-[17px] font-semibold tabular-nums text-light-primary">
                        {product.price}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
