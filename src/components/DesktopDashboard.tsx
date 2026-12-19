import React from 'react';
import {
  ADVICE_CONTENT,
  AirMode,
  DesktopView,
  InsightResponse,
  PRODUCT_HIGHLIGHTS,
  PRODUCTS,
  ProductItem,
  ReadingPoint,
  StationData,
  TRAFFIC_BY_MODE,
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
import { AdviceScreen, MapScreen, ProductsScreen, TodayScreen } from './MobileScreens';
import { ProductImage } from './ProductImage';
import { UlaanbaatarMap } from './UlaanbaatarMap';

interface DesktopDashboardProps {
  station: StationData;
  stations: StationData[];
  cleanest3: StationData[];
  dirtiest3: StationData[];
  avgAqi: number;
  cityLevel: string;
  updatedAt: string | null;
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

export const DesktopDashboard: React.FC<DesktopDashboardProps> = ({
  station,
  stations,
  cleanest3,
  dirtiest3,
  avgAqi,
  cityLevel,
  updatedAt,
  history,
  isLoading,
  errorMessage,
  airMode,
  uxGroup,
  desktopView,
  onSelectStation,
  onChangeAirMode,
  onChangeUxGroup,
  onChangeDesktopView,
  onOpenProduct,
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
  const aqiTokens = getAqiVisualTokens(station.aqi);
  const adviceData = ADVICE_CONTENT[airMode][uxGroup];
  const highlightedProducts = PRODUCT_HIGHLIGHTS[airMode][uxGroup];
  const traffic = TRAFFIC_BY_MODE[airMode];
  const activeUxLabel = UX_GROUPS.find((g) => g.id === uxGroup)?.label ?? 'Энгийн';

  const shellGradient =
    airMode === 'clean'
      ? 'from-sky-top via-sky-mid to-sky-bottom'
      : 'from-smog-top via-smog-mid to-smog-bottom';

  const viewNavItems: { id: DesktopView; label: string; icon: string }[] = [
    { id: 'dashboard', label: 'Вэб самбар', icon: 'dashboard' },
    { id: 'today', label: 'Өнөөдөр', icon: 'wb_sunny' },
    { id: 'map', label: 'Газрын зураг', icon: 'map' },
    { id: 'advice', label: 'Зөвлөгөө', icon: 'health_and_safety' },
    { id: 'products', label: 'Бараа', icon: 'shopping_bag' },
  ];

  const cleanestSummary = cleanest3.map((s) => `${s.name} (${s.aqi})`).join(', ');
  const dirtiestSummary = dirtiest3.map((s) => `${s.name} (${s.aqi})`).join(', ');

  return (
    <div
      className={`min-h-screen flex flex-row bg-gradient-to-b ${shellGradient} transition-colors duration-200`}
    >
      {/* Left Sidebar: Brand + View Switcher + Station List */}
      <aside className="w-80 shrink-0 min-h-screen bg-white/95 border-r border-light-outline-variant p-6 flex flex-col gap-5">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon name="air" className="text-[22px] text-light-primary" />
            <h1 className="text-[20px] font-semibold text-light-on-surface whitespace-nowrap">
              Агаар УБ
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[12px] font-medium tabular-nums text-light-on-surface-variant">
              {formatTimeHHMM(updatedAt)}
            </span>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Шинэчлэх"
              className="w-7 h-7 rounded-full flex items-center justify-center text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container-low transition-colors disabled:opacity-50"
            >
              <Icon name="refresh" className={`text-[16px] ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        <InstallAppButton variant="sidebar" />

        {/* Compact View Navigation */}
        <nav aria-label="Дэлгэцийн горим" className="grid grid-cols-2 gap-1.5">
          {viewNavItems.map((item) => {
            const active = desktopView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeDesktopView(item.id)}
                className={`px-2.5 py-2 rounded-xl text-[12px] font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  item.id === 'dashboard' ? 'col-span-2' : ''
                } ${
                  active
                    ? 'bg-light-primary text-white'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <Icon name={item.icon} filled={active} className="text-[16px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Station List */}
        <div className="flex flex-col gap-2.5 flex-1 min-h-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[12px] font-medium text-light-on-surface-variant tracking-wide">
              Станцын жагсаалт
            </h2>
            <span className="text-[11px] text-light-on-surface-variant tabular-nums">
              {stations.length} станц
            </span>
          </div>

          <button
            type="button"
            onClick={onLocateMe}
            disabled={isLocating}
            className="w-full px-3 py-2 rounded-xl text-[12px] font-medium bg-light-surface-container-low hover:bg-light-primary-container text-light-primary flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <Icon
              name={isLocating ? 'sync' : 'my_location'}
              className={`text-[16px] shrink-0 ${isLocating ? 'animate-spin' : ''}`}
            />
            <span>{isLocating ? 'Байршил хайж байна...' : 'Миний байршил'}</span>
          </button>

          {locationMessage && (
            <p className="text-[11px] text-light-on-surface-variant px-1">{locationMessage}</p>
          )}

          <div className="flex flex-col gap-2 overflow-y-auto pr-0.5">
            {stations.map((item) => {
              const tokens = getAqiVisualTokens(item.aqi);
              const isSelected = item.id === station.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectStation(item)}
                  className={`w-full text-left bg-white border rounded-2xl px-4 py-3 flex items-center justify-between gap-2 transition-colors ${
                    isSelected
                      ? 'border-light-primary'
                      : 'border-light-outline-variant/70 hover:bg-light-surface-container-low'
                  }`}
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-[15px] font-semibold text-light-on-surface truncate">
                      {item.name}
                    </span>
                    <span className="text-[12px] font-medium text-light-on-surface-variant truncate">
                      {item.district}
                    </span>
                  </div>
                  <span
                    className={`text-[14px] font-medium tabular-nums ${tokens.bgClass} ${tokens.textClass} px-3 py-1 rounded-full shrink-0`}
                  >
                    {item.aqi}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      {desktopView === 'dashboard' ? (
        <main className="flex-1 p-6 flex flex-col gap-5 max-w-5xl mx-auto w-full">
          {errorMessage && (
            <div className="bg-white/95 border border-aqi-unhealthy/60 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-[13px] text-light-on-surface">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={onRefresh}
                className="text-[12px] font-semibold text-light-primary hover:underline whitespace-nowrap"
              >
                Дахин оролдох
              </button>
            </div>
          )}

          {/* Top Hero AQI + Metrics + 6-Color Scale */}
          <section className="grid grid-cols-12 gap-4 items-center">
            <div className="col-span-5 flex items-center gap-4">
              <div
                className={`w-36 h-36 rounded-full bg-white/95 border-[6px] ${aqiTokens.borderClass} flex flex-col items-center justify-center shrink-0 transition-colors duration-200`}
              >
                <span className="text-[12px] font-medium text-light-on-surface-variant">AQI</span>
                <span className="text-[44px] font-light leading-none tabular-nums text-light-on-surface">
                  {station.aqi}
                </span>
              </div>
              <div className="flex flex-col items-start gap-2 min-w-0">
                <h2 className="text-[28px] font-medium leading-tight text-light-on-surface truncate max-w-full">
                  {station.name}
                </h2>
                <span
                  className={`inline-flex items-center px-4 py-1 rounded-full ${aqiTokens.bgClass} ${aqiTokens.textClass}`}
                >
                  <span className="text-[14px] font-medium whitespace-nowrap">{station.level}</span>
                </span>
              </div>
            </div>

            <div className="col-span-7 flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-3">
                <article className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-1">
                  <span className="text-[12px] font-medium text-light-on-surface-variant">
                    PM2.5
                  </span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[20px] font-semibold tabular-nums text-light-on-surface">
                      {station.pm25}
                    </span>
                    <span className="text-[12px] font-medium text-light-on-surface-variant">
                      мкг/м³
                    </span>
                  </div>
                </article>
                <article className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-1">
                  <span className="text-[12px] font-medium text-light-on-surface-variant">
                    Дулаан
                  </span>
                  <span className="text-[20px] font-semibold tabular-nums text-light-on-surface">
                    {station.temp}°C
                  </span>
                </article>
                <article className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col gap-1">
                  <span className="text-[12px] font-medium text-light-on-surface-variant">
                    Салхи
                  </span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[20px] font-semibold tabular-nums text-light-on-surface">
                      {station.wind}
                    </span>
                    <span className="text-[12px] font-medium text-light-on-surface-variant">
                      м/с
                    </span>
                  </div>
                </article>
              </div>

              <AqiScaleBar range={station.range} markerLeft={station.markerLeft} className="!p-3" />
            </div>
          </section>

          {/* 24-hour City Average AQI Mini Chart */}
          <AqiHistoryChart
            history={history}
            avgAqi={avgAqi}
            cityLevel={cityLevel}
            isLoading={isLoading}
          />

          {/* Middle Grid: Map + Products */}
          <section className="grid grid-cols-12 gap-4 items-stretch">
            {/* Map Column */}
            <article className="col-span-8 bg-white/95 border border-light-outline-variant/70 rounded-2xl p-3 flex flex-col gap-2 h-full">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[16px] font-semibold text-light-on-surface">Газрын зураг</h2>
                <span className="text-[12px] font-medium text-light-on-surface-variant">
                  Туул гол • УБ
                </span>
              </div>
              <UlaanbaatarMap
                stations={stations}
                selectedStationId={station.id}
                onSelectStation={onSelectStation}
                heightClass="flex-1 min-h-72"
                compactMarkers
              />
              <div className="flex flex-col gap-0.5 px-1 pt-1 text-[12px] font-medium text-light-on-surface-variant tabular-nums">
                {cleanestSummary && <span>Хамгийн цэвэр: {cleanestSummary}</span>}
                {dirtiestSummary && <span>Хамгийн бохир: {dirtiestSummary}</span>}
              </div>
            </article>

            {/* Products Column */}
            <article className="col-span-4 bg-white/95 border border-light-outline-variant/70 rounded-2xl p-4 flex flex-col justify-between gap-3 h-full">
              <h2 className="text-[16px] font-semibold text-light-on-surface">
                Санал болгож буй бараа
              </h2>
              <div className="flex flex-col gap-2">
                {PRODUCTS.map((product) => {
                  const isHighlighted = highlightedProducts.includes(product.id);
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className={`w-full text-left flex items-center gap-3 p-2.5 rounded-xl border transition-colors duration-150 ${
                        isHighlighted
                          ? 'bg-white border-light-primary'
                          : 'bg-light-surface-container-low/70 border-transparent hover:bg-white'
                      }`}
                    >
                      <ProductImage
                        src={product.image}
                        fallbackSrc={product.fallbackImage}
                        alt={product.name}
                        className="w-14 h-14 rounded-lg object-cover shrink-0"
                      />
                      <div className="flex-1 flex flex-col min-w-0">
                        <span className="text-[14px] font-medium text-light-on-surface truncate">
                          {product.name}
                        </span>
                        <span className="text-[12px] font-medium tabular-nums text-light-primary">
                          {product.price}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </article>
          </section>

          {/* Per-station AI Insight Card */}
          <AiInsightCard
            station={station}
            insight={insight}
            isLoading={insightLoading}
            error={insightError}
            onRetry={onRetryInsight}
          />

          {/* Large, Scannable Advice Section */}
          <section className="bg-white/95 border border-light-outline-variant/70 rounded-2xl p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="text-[20px] font-semibold text-light-on-surface">Зөвлөгөө</h2>
                <span className="text-[12px] font-medium bg-light-primary-container text-light-on-surface px-3 py-1 rounded-full">
                  {activeUxLabel}
                </span>
              </div>
              <div role="group" aria-label="Хэрэглэгчийн бүлэг" className="flex flex-wrap gap-1.5">
                {UX_GROUPS.map((grp) => {
                  const active = uxGroup === grp.id;
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeUxGroup(grp.id)}
                      className={`text-[12px] font-medium px-3 py-1.5 rounded-full whitespace-nowrap transition-colors duration-150 ${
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
            </div>

            <div className="grid grid-cols-3 gap-3">
              {adviceData.items.map((item) => (
                <div
                  key={item.title}
                  className="bg-light-surface-container-low/80 border border-light-outline-variant/50 rounded-2xl p-4 flex items-start gap-3"
                >
                  <div
                    className={`w-11 h-11 rounded-lg ${item.tintClass} flex items-center justify-center shrink-0`}
                  >
                    <Icon name={item.icon} className="text-[22px] text-light-on-surface" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-[16px] font-semibold text-light-on-surface">
                      {item.title}
                    </h3>
                    <p className="text-[14px] text-light-on-surface-variant leading-snug">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-light-surface-container-low rounded-xl px-4 py-3 flex items-center gap-2 border border-light-outline-variant/50">
              <span className="text-[15px] font-semibold text-light-primary shrink-0">
                Үгүй бол:
              </span>
              <span className="text-[14px] text-light-on-surface">{adviceData.fallback}</span>
            </div>
          </section>

          {/* Compact Traffic Strip */}
          <section className="bg-white/95 border border-light-outline-variant/70 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Icon name="directions_car" className="text-[20px] text-light-primary shrink-0" />
              <h2 className="text-[16px] font-semibold text-light-on-surface">Түгжрэл</h2>
              <span
                className={`text-[12px] font-medium ${traffic.badgeBgClass} px-3 py-1 rounded-full whitespace-nowrap`}
              >
                {traffic.badgeText}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {traffic.routes.map((route) => (
                <div
                  key={route.name}
                  className="bg-light-surface-container-low rounded-full px-3 py-1 flex items-center gap-1.5"
                >
                  <span className={`w-2 h-2 rounded-full ${route.dotColorClass}`} aria-hidden="true" />
                  <span className="text-[12px] font-medium text-light-on-surface tabular-nums whitespace-nowrap">
                    {route.name}: {route.minutes} мин
                  </span>
                </div>
              ))}
            </div>
          </section>
        </main>
      ) : (
        <div className="flex-1 flex flex-col py-4 px-6">
          {desktopView === 'today' && (
            <TodayScreen
              station={station}
              stations={stations}
              cleanest3={cleanest3}
              dirtiest3={dirtiest3}
              avgAqi={avgAqi}
              cityLevel={cityLevel}
              updatedAt={updatedAt}
              history={history}
              isLoading={isLoading}
              airMode={airMode}
              uxGroup={uxGroup}
              onSelectStation={onSelectStation}
              onChangeAirMode={onChangeAirMode}
              onChangeUxGroup={onChangeUxGroup}
              onOpenProduct={onOpenProduct}
              onOpenStationPicker={onOpenStationPicker}
              onRefresh={onRefresh}
              insight={insight}
              insightLoading={insightLoading}
              insightError={insightError}
              onRetryInsight={onRetryInsight}
              isLocating={isLocating}
              locationMessage={locationMessage}
              onLocateMe={onLocateMe}
            />
          )}
          {desktopView === 'map' && (
            <MapScreen
              station={station}
              stations={stations}
              cleanest3={cleanest3}
              dirtiest3={dirtiest3}
              avgAqi={avgAqi}
              cityLevel={cityLevel}
              updatedAt={updatedAt}
              history={history}
              isLoading={isLoading}
              airMode={airMode}
              uxGroup={uxGroup}
              onSelectStation={onSelectStation}
              onChangeAirMode={onChangeAirMode}
              onChangeUxGroup={onChangeUxGroup}
              onOpenProduct={onOpenProduct}
              onRefresh={onRefresh}
              insight={insight}
              insightLoading={insightLoading}
              insightError={insightError}
              onRetryInsight={onRetryInsight}
              isLocating={isLocating}
              locationMessage={locationMessage}
              onLocateMe={onLocateMe}
            />
          )}
          {desktopView === 'advice' && (
            <AdviceScreen
              station={station}
              stations={stations}
              cleanest3={cleanest3}
              dirtiest3={dirtiest3}
              avgAqi={avgAqi}
              cityLevel={cityLevel}
              updatedAt={updatedAt}
              history={history}
              isLoading={isLoading}
              airMode={airMode}
              uxGroup={uxGroup}
              onSelectStation={onSelectStation}
              onChangeAirMode={onChangeAirMode}
              onChangeUxGroup={onChangeUxGroup}
              onOpenProduct={onOpenProduct}
              onRefresh={onRefresh}
              insight={insight}
              insightLoading={insightLoading}
              insightError={insightError}
              onRetryInsight={onRetryInsight}
              isLocating={isLocating}
              locationMessage={locationMessage}
              onLocateMe={onLocateMe}
            />
          )}
          {desktopView === 'products' && (
            <ProductsScreen
              station={station}
              stations={stations}
              cleanest3={cleanest3}
              dirtiest3={dirtiest3}
              avgAqi={avgAqi}
              cityLevel={cityLevel}
              updatedAt={updatedAt}
              history={history}
              isLoading={isLoading}
              airMode={airMode}
              uxGroup={uxGroup}
              onSelectStation={onSelectStation}
              onChangeAirMode={onChangeAirMode}
              onChangeUxGroup={onChangeUxGroup}
              onOpenProduct={onOpenProduct}
              onRefresh={onRefresh}
              insight={insight}
              insightLoading={insightLoading}
              insightError={insightError}
              onRetryInsight={onRetryInsight}
              isLocating={isLocating}
              locationMessage={locationMessage}
              onLocateMe={onLocateMe}
            />
          )}
        </div>
      )}
    </div>
  );
};
