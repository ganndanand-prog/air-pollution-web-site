/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPage } from './components/AdminPage';
import { DesktopDashboard } from './components/DesktopDashboard';
import { Icon } from './components/Icon';
import {
  AdviceScreen,
  MapScreen,
  ProductsScreen,
  TodayScreen,
  TrafficScreen,
} from './components/MobileScreens';
import { ProductDetailModal } from './components/ProductDetailModal';
import { StationPickerModal } from './components/StationPickerModal';
import { TrafficProvider } from './components/TrafficContext';
import {
  AirApiResponse,
  AirMode,
  CLEANEST_STATIONS,
  DesktopView,
  InsightResponse,
  MobileTab,
  PRODUCT_HIGHLIGHTS,
  ProductItem,
  ReadingPoint,
  STATIONS,
  StationData,
  UxGroupId,
  findNearestStation,
} from './data/airQualityData';

const MOBILE_TABS: { id: MobileTab; label: string; icon: string }[] = [
  { id: 'today', label: 'Өнөөдөр', icon: 'wb_sunny' },
  { id: 'map', label: 'Зураг', icon: 'map' },
  { id: 'traffic', label: 'Түгжрэл', icon: 'traffic' },
  { id: 'advice', label: 'Зөвлөгөө', icon: 'health_and_safety' },
  { id: 'products', label: 'Бараа', icon: 'shopping_bag' },
];

export default function App() {
  const [stations, setStations] = useState<StationData[]>(STATIONS);
  const [selectedStation, setSelectedStation] = useState<StationData>(STATIONS[0]);
  const selectedStationRef = useRef<StationData>(selectedStation);
  useEffect(() => {
    selectedStationRef.current = selectedStation;
  }, [selectedStation]);
  const [cleanest3, setCleanest3] = useState<StationData[]>(CLEANEST_STATIONS);
  const [dirtiest3, setDirtiest3] = useState<StationData[]>(
    [...STATIONS].sort((a, b) => b.aqi - a.aqi).slice(0, 3)
  );
  const [avgAqi, setAvgAqi] = useState<number>(76);
  const [cityLevel, setCityLevel] = useState<string>('Дунд');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [weatherSource, setWeatherSource] = useState<string | null>(null);
  const [history, setHistory] = useState<ReadingPoint[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hasAirLoaded, setHasAirLoaded] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [insight, setInsight] = useState<InsightResponse | null>(null);
  const [insightLoading, setInsightLoading] = useState<boolean>(false);
  const [insightError, setInsightError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  const [airMode, setAirMode] = useState<AirMode>(STATIONS[0].mode);
  const [uxGroup, setUxGroup] = useState<UxGroupId>('general');
  const [mobileTab, setMobileTab] = useState<MobileTab>('today');
  const [desktopView, setDesktopView] = useState<DesktopView>('dashboard');
  const [activeProduct, setActiveProduct] = useState<ProductItem | null>(null);
  const [isStationPickerOpen, setIsStationPickerOpen] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [dismissedQuotaBanner, setDismissedQuotaBanner] = useState(false);
  const [gmpConfigError, setGmpConfigError] = useState<string | null>(null);
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.location.hash.startsWith('#/admin') : false
  );
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setIsAdminRoute(window.location.hash.startsWith('#/admin'));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    const handleConfigError = (evt: Event) => {
      const detail = (evt as CustomEvent<{ reason?: string }>).detail;
      setGmpConfigError(detail?.reason || 'invalid-key');
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    window.addEventListener('gmp-config-error', handleConfigError);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
      window.removeEventListener('gmp-config-error', handleConfigError);
    };
  }, []);

  const fetchAirData = useCallback(async (signal?: AbortSignal, forceRefresh = false) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const url = forceRefresh ? `/api/air?refresh=1&_t=${Date.now()}` : '/api/air';
      const response = await fetch(url, { signal, cache: forceRefresh ? 'no-store' : 'default' });
      if (!response.ok) {
        let serverError = '';
        try {
          const errPayload = await response.json();
          if (typeof errPayload?.error === 'string' && errPayload.error.trim()) {
            serverError = errPayload.error.trim();
          }
        } catch {
          // Ignore non-JSON error body
        }
        throw new Error(serverError || `HTTP ${response.status}`);
      }
      const data: AirApiResponse = await response.json();

      if (Array.isArray(data.stations) && data.stations.length > 0) {
        setStations(data.stations);
        const currentSel = selectedStationRef.current;
        const matched = data.stations.find(
          (s) => s.id === currentSel.id || s.name === currentSel.name
        );
        const next = matched ?? data.stations[0];
        setSelectedStation(next);
        setAirMode(next.mode);
      }
      if (Array.isArray(data.cleanest3)) {
        setCleanest3(data.cleanest3);
      }
      if (Array.isArray(data.dirtiest3)) {
        setDirtiest3(data.dirtiest3);
      }
      if (typeof data.avgAqi === 'number') {
        setAvgAqi(data.avgAqi);
      }
      if (data.level) {
        setCityLevel(data.level);
      }
      if (data.weatherUpdatedAt || data.updatedAt) {
        setUpdatedAt(forceRefresh ? new Date().toISOString() : (data.weatherUpdatedAt || data.updatedAt));
      } else {
        setUpdatedAt(new Date().toISOString());
      }
      setWeatherSource(data.weatherSource ?? null);
      if (Array.isArray(data.history)) {
        setHistory(data.history);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const msg =
        err instanceof Error && err.message && !err.message.startsWith('HTTP ')
          ? err.message
          : 'Агаарын чанарын серверийн мэдээллийг шинэчлэхэд алдаа гарлаа.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
      setHasAirLoaded(true);
    }
  }, []);

  const fetchInsight = useCallback(async (stationUidOrId: string, signal?: AbortSignal) => {
    setInsightLoading(true);
    setInsightError(null);
    try {
      const response = await fetch(
        `/api/insight?station=${encodeURIComponent(stationUidOrId)}`,
        { signal }
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const errMsg =
          typeof payload?.error === 'string' && payload.error.trim()
            ? payload.error.trim()
            : 'AI зөвлөгөө ачаалахад алдаа гарлаа.';
        throw new Error(errMsg);
      }
      setInsight(payload as InsightResponse);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setInsight(null);
      setInsightError(
        err instanceof Error && err.message
          ? err.message
          : 'AI зөвлөгөө ачаалахад алдаа гарлаа.'
      );
    } finally {
      setInsightLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdminRoute) return;
    const controller = new AbortController();
    fetchAirData(controller.signal);
    return () => controller.abort();
  }, [fetchAirData, isAdminRoute]);

  useEffect(() => {
    if (isAdminRoute || !hasAirLoaded) return;
    const stationKey = String(selectedStation.uid ?? selectedStation.id);
    const controller = new AbortController();
    fetchInsight(stationKey, controller.signal);
    return () => controller.abort();
  }, [isAdminRoute, hasAirLoaded, selectedStation.id, selectedStation.uid, fetchInsight]);

  const handleSelectStation = (station: StationData) => {
    setSelectedStation(station);
    setAirMode(station.mode);
  };

  const handleChangeAirMode = (mode: AirMode) => {
    setAirMode(mode);
    if (mode === 'smog' && selectedStation.mode !== 'smog') {
      const smogStation =
        stations.find((s) => s.mode === 'smog') ??
        dirtiest3[0] ??
        stations[stations.length - 1];
      if (smogStation) setSelectedStation(smogStation);
    } else if (mode === 'clean' && selectedStation.mode !== 'clean') {
      const cleanStation = stations.find((s) => s.mode === 'clean') ?? cleanest3[0] ?? stations[0];
      if (cleanStation) setSelectedStation(cleanStation);
    }
  };

  const handleRefresh = () => {
    fetchAirData(undefined, true);
  };

  const handleRetryInsight = () => {
    const stationKey = String(selectedStation.uid ?? selectedStation.id);
    fetchInsight(stationKey);
  };

  const handleLocateMe = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocationMessage('Таны хөтөч байршил тодорхойлохыг дэмжихгүй байна.');
      return;
    }

    setIsLocating(true);
    setLocationMessage(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        // Ephemeral distance calculation only; coordinates are never persisted
        const nearest = findNearestStation(
          position.coords.latitude,
          position.coords.longitude,
          stations
        );
        setIsLocating(false);
        if (nearest) {
          handleSelectStation(nearest);
          setLocationMessage(`Ойрын станц: ${nearest.name}`);
        } else {
          setLocationMessage('Ойролцоох станц олдсонгүй.');
        }
      },
      (geoError) => {
        setIsLocating(false);
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setLocationMessage('Байршлын зөвшөөрөл олгогдоогүй байна.');
        } else {
          setLocationMessage('Байршил тодорхойлж чадсангүй.');
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 60000,
      }
    );
  };

  const mobileShellBg =
    airMode === 'smog'
      ? 'from-smog-top via-smog-mid to-smog-bottom'
      : mobileTab === 'today'
      ? 'from-canvas-top via-canvas-mid to-canvas-bottom'
      : 'from-sky-top via-sky-mid to-sky-bottom';

  const highlightedProductIds = PRODUCT_HIGHLIGHTS[airMode][uxGroup];

  if (isAdminRoute) {
    return <AdminPage />;
  }

  return (
    <TrafficProvider stations={stations} stationsReady={hasAirLoaded}>
      {gmpConfigError ? (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            {gmpConfigError === 'referer'
              ? `Google Maps API түлхүүрийн HTTP referrer хязгаарлалтад ${typeof window !== 'undefined' ? window.location.origin : 'энэ домайн'}/* хаягийг нэмнэ үү.`
              : gmpConfigError === 'api-disabled'
              ? 'Google Cloud дээр Maps JavaScript API, Routes API болон Places API (New)-г идэвхжүүлнэ үү.'
              : gmpConfigError === 'billing'
              ? 'Google Cloud төслийн billing идэвхгүй байна. Billing-ээ шалгана уу.'
              : 'Google Maps API түлхүүр буруу эсвэл хүчингүй байна. Vercel орчны хувьсагчаа шалгана уу.'}
          </span>
        </div>
      ) : (
        gmpQuotaExceeded && !dismissedQuotaBanner && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 pl-4 pr-10 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
            <button
              type="button"
              onClick={() => setDismissedQuotaBanner(true)}
              aria-label="Хаах"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-amber-800 hover:bg-amber-100 transition-colors"
            >
              <Icon name="close" className="text-[16px]" />
            </button>
          </div>
        )
      )}

      {/* Desktop Web Version (lg+) */}
      {isDesktop ? (
        <DesktopDashboard
          station={selectedStation}
          stations={stations}
          cleanest3={cleanest3}
          dirtiest3={dirtiest3}
          avgAqi={avgAqi}
          cityLevel={cityLevel}
          updatedAt={updatedAt}
          weatherSource={weatherSource}
          history={history}
          isLoading={isLoading}
          errorMessage={errorMessage}
          airMode={airMode}
          uxGroup={uxGroup}
          desktopView={desktopView}
          onSelectStation={handleSelectStation}
          onChangeAirMode={handleChangeAirMode}
          onChangeUxGroup={setUxGroup}
          onChangeDesktopView={setDesktopView}
          onOpenProduct={setActiveProduct}
          onOpenStationPicker={() => setIsStationPickerOpen(true)}
          onRefresh={handleRefresh}
          insight={insight}
          insightLoading={insightLoading}
          insightError={insightError}
          onRetryInsight={handleRetryInsight}
          isLocating={isLocating}
          locationMessage={locationMessage}
          onLocateMe={handleLocateMe}
        />
      ) : (
        <div
          className={`min-h-screen flex flex-col justify-between bg-gradient-to-b ${mobileShellBg} transition-colors duration-200`}
        >
        <div className="flex-1 flex flex-col pb-4">
          {errorMessage && (
            <div className="mx-4 mt-4 bg-white/95 border border-aqi-unhealthy/60 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-[12px] text-light-on-surface">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={handleRefresh}
                className="font-semibold text-light-primary whitespace-nowrap"
              >
                Дахин
              </button>
            </div>
          )}

          {mobileTab === 'today' && (
            <TodayScreen
              station={selectedStation}
              stations={stations}
              cleanest3={cleanest3}
              dirtiest3={dirtiest3}
              avgAqi={avgAqi}
              cityLevel={cityLevel}
              updatedAt={updatedAt}
              weatherSource={weatherSource}
              history={history}
              isLoading={isLoading}
              airMode={airMode}
              uxGroup={uxGroup}
              onSelectStation={handleSelectStation}
              onChangeAirMode={handleChangeAirMode}
              onChangeUxGroup={setUxGroup}
              onOpenProduct={setActiveProduct}
              onOpenStationPicker={() => setIsStationPickerOpen(true)}
              onRefresh={handleRefresh}
              insight={insight}
              insightLoading={insightLoading}
              insightError={insightError}
              onRetryInsight={handleRetryInsight}
              isLocating={isLocating}
              locationMessage={locationMessage}
              onLocateMe={handleLocateMe}
              onOpenTraffic={() => setMobileTab('traffic')}
            />
          )}
          {mobileTab === 'traffic' && (
            <TrafficScreen
              station={selectedStation}
              stations={stations}
              cleanest3={cleanest3}
              dirtiest3={dirtiest3}
              avgAqi={avgAqi}
              cityLevel={cityLevel}
              updatedAt={updatedAt}
              weatherSource={weatherSource}
              history={history}
              isLoading={isLoading}
              airMode={airMode}
              uxGroup={uxGroup}
              onSelectStation={handleSelectStation}
              onChangeAirMode={handleChangeAirMode}
              onChangeUxGroup={setUxGroup}
              onOpenProduct={setActiveProduct}
              onOpenStationPicker={() => setIsStationPickerOpen(true)}
              onRefresh={handleRefresh}
              insight={insight}
              insightLoading={insightLoading}
              insightError={insightError}
              onRetryInsight={handleRetryInsight}
              isLocating={isLocating}
              locationMessage={locationMessage}
              onLocateMe={handleLocateMe}
            />
          )}
          {mobileTab === 'map' && (
            <MapScreen
              station={selectedStation}
              stations={stations}
              cleanest3={cleanest3}
              dirtiest3={dirtiest3}
              avgAqi={avgAqi}
              cityLevel={cityLevel}
              updatedAt={updatedAt}
              weatherSource={weatherSource}
              history={history}
              isLoading={isLoading}
              airMode={airMode}
              uxGroup={uxGroup}
              onSelectStation={handleSelectStation}
              onChangeAirMode={handleChangeAirMode}
              onChangeUxGroup={setUxGroup}
              onOpenProduct={setActiveProduct}
              onOpenStationPicker={() => setIsStationPickerOpen(true)}
              onRefresh={handleRefresh}
              insight={insight}
              insightLoading={insightLoading}
              insightError={insightError}
              onRetryInsight={handleRetryInsight}
              isLocating={isLocating}
              locationMessage={locationMessage}
              onLocateMe={handleLocateMe}
            />
          )}
          {mobileTab === 'advice' && (
            <AdviceScreen
              station={selectedStation}
              stations={stations}
              cleanest3={cleanest3}
              dirtiest3={dirtiest3}
              avgAqi={avgAqi}
              cityLevel={cityLevel}
              updatedAt={updatedAt}
              weatherSource={weatherSource}
              history={history}
              isLoading={isLoading}
              airMode={airMode}
              uxGroup={uxGroup}
              onSelectStation={handleSelectStation}
              onChangeAirMode={handleChangeAirMode}
              onChangeUxGroup={setUxGroup}
              onOpenProduct={setActiveProduct}
              onOpenStationPicker={() => setIsStationPickerOpen(true)}
              onRefresh={handleRefresh}
              insight={insight}
              insightLoading={insightLoading}
              insightError={insightError}
              onRetryInsight={handleRetryInsight}
              isLocating={isLocating}
              locationMessage={locationMessage}
              onLocateMe={handleLocateMe}
            />
          )}
          {mobileTab === 'products' && (
            <ProductsScreen
              station={selectedStation}
              stations={stations}
              cleanest3={cleanest3}
              dirtiest3={dirtiest3}
              avgAqi={avgAqi}
              cityLevel={cityLevel}
              updatedAt={updatedAt}
              weatherSource={weatherSource}
              history={history}
              isLoading={isLoading}
              airMode={airMode}
              uxGroup={uxGroup}
              onSelectStation={handleSelectStation}
              onChangeAirMode={handleChangeAirMode}
              onChangeUxGroup={setUxGroup}
              onOpenProduct={setActiveProduct}
              onOpenStationPicker={() => setIsStationPickerOpen(true)}
              onRefresh={handleRefresh}
              insight={insight}
              insightLoading={insightLoading}
              insightError={insightError}
              onRetryInsight={handleRetryInsight}
              isLocating={isLocating}
              locationMessage={locationMessage}
              onLocateMe={handleLocateMe}
            />
          )}

          <div className="px-4 pt-3 flex justify-center">
            <a
              href="#/admin"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium text-light-on-surface-variant hover:text-light-primary transition-colors"
            >
              <Icon name="admin_panel_settings" className="text-[16px]" />
              <span>Админ самбар</span>
            </a>
          </div>
        </div>

        {/* Sticky Bottom 4-Tab Navigation (Thumb Zone, >= 44px targets) */}
        <nav
          aria-label="Үндсэн цэс"
          className="sticky bottom-0 z-20 bg-white/95 backdrop-blur-md border-t border-light-outline-variant pb-safe"
        >
          <div role="tablist" className="grid grid-cols-5 px-1 pt-1">
            {MOBILE_TABS.map((tab) => {
              const active = mobileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMobileTab(tab.id)}
                  className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-xl transition-colors whitespace-nowrap ${
                    active
                      ? 'text-light-primary font-semibold'
                      : 'text-light-on-surface-variant hover:text-light-on-surface font-medium'
                  }`}
                >
                  {active && (
                    <span
                      className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-light-primary"
                      aria-hidden="true"
                    />
                  )}
                  <Icon name={tab.icon} filled={active} className="text-[22px]" />
                  <span className="text-[11px] leading-tight">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
        </div>
      )}

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={activeProduct}
        isRecommended={activeProduct ? highlightedProductIds.includes(activeProduct.id) : false}
        airMode={airMode}
        onClose={() => setActiveProduct(null)}
      />

      {/* Station Picker Modal */}
      <StationPickerModal
        isOpen={isStationPickerOpen}
        stations={stations}
        selectedStationId={selectedStation.id}
        onSelectStation={handleSelectStation}
        onLocateMe={handleLocateMe}
        isLocating={isLocating}
        onClose={() => setIsStationPickerOpen(false)}
      />
    </TrafficProvider>
  );
}
