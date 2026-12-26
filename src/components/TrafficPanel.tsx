import React, { useEffect, useMemo } from 'react';
import { StationData, formatTimeHHMM } from '../data/airQualityData';
import {
  DirectionTrafficResult,
  SEVERITY_STYLES,
  formatCountdownMMSS,
  formatDistanceKm,
} from '../data/trafficTypes';
import { ActiveRouteOverlay, GoogleTrafficMap } from './GoogleTrafficMap';
import { Icon } from './Icon';
import { PlaceSearchInput } from './PlaceSearchInput';
import { useTraffic } from './TrafficContext';

interface TrafficPanelProps {
  stations: StationData[];
  selectedStationId: string;
  onSelectStation: (station: StationData) => void;
  compact?: boolean;
}

export const TrafficPanel: React.FC<TrafficPanelProps> = ({
  stations,
  selectedStationId,
  onSelectStation,
  compact = false,
}) => {
  const {
    hasApiKey,
    isMapsConfigLoading,
    quotaExceeded,
    origin,
    originLabel,
    isUsingUserLocation,
    isLocating,
    locationNotice,
    directions,
    selectedDirection,
    activeCustomRoute,
    isRefreshing,
    lastUpdatedAt,
    nextRefreshMs,
    trafficError,
    showTrafficLayer,
    savedDestinations,
    activateTraffic,
    setTrafficScreenVisible,
    setShowTrafficLayer,
    selectDirection,
    locateUser,
    refreshTraffic,
    computeCustomDestination,
    clearCustomRoute,
    saveDestination,
    removeSavedDestination,
  } = useTraffic();

  useEffect(() => {
    activateTraffic();
    setTrafficScreenVisible(true);
    return () => setTrafficScreenVisible(false);
  }, [activateTraffic, setTrafficScreenVisible]);

  const readyDirections = useMemo(
    () => directions.filter((d) => d.status === 'ready'),
    [directions]
  );

  const summaryRecommendation = useMemo(() => {
    if (readyDirections.length === 0) return null;
    const sorted = [...readyDirections].sort((a, b) => a.trafficRatio - b.trafficRatio);
    const clearest = sorted[0];
    const busiest = sorted[sorted.length - 1];
    return { clearest, busiest };
  }, [readyDirections]);

  const activeRouteOverlay: ActiveRouteOverlay | null = useMemo(() => {
    if (activeCustomRoute && activeCustomRoute.status === 'ready') {
      return {
        destinationName: activeCustomRoute.destinationName,
        destination: activeCustomRoute.destination,
        path: activeCustomRoute.path,
        speedSegments: activeCustomRoute.speedSegments,
        severity: activeCustomRoute.severity,
        durationMinutes: activeCustomRoute.durationMinutes,
      };
    }
    if (selectedDirection) {
      const dirItem = directions.find((d) => d.direction === selectedDirection);
      if (dirItem && dirItem.status === 'ready') {
        return {
          destinationName: dirItem.destinationName,
          destination: dirItem.destination,
          path: dirItem.path,
          speedSegments: dirItem.speedSegments,
          severity: dirItem.severity,
          durationMinutes: dirItem.durationMinutes,
        };
      }
    }
    return null;
  }, [activeCustomRoute, selectedDirection, directions]);

  const renderDirectionCard = (item: DirectionTrafficResult) => {
    const isSelected = !activeCustomRoute && selectedDirection === item.direction;
    const sevStyle = SEVERITY_STYLES[item.severity];
    const isLoading = item.status === 'loading' || item.status === 'idle';

    return (
      <button
        key={item.direction}
        type="button"
        aria-pressed={isSelected}
        onClick={() => selectDirection(item.direction)}
        className={`text-left bg-white/95 border rounded-2xl p-4 flex flex-col gap-2.5 transition-colors duration-150 ${
          isSelected
            ? 'border-light-primary bg-light-primary/[0.04]'
            : 'border-light-outline-variant/80 hover:bg-white'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isSelected ? 'bg-light-primary text-white' : 'bg-light-surface-container-low text-light-primary'
              }`}
            >
              <Icon name={item.arrowIcon} className="text-[20px]" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-[12px] font-medium text-light-on-surface-variant truncate">
                {item.directionPhrase}
              </span>
              <span className="text-[15px] font-semibold text-light-on-surface truncate">
                {item.destinationName}
              </span>
            </div>
          </div>

          {item.status === 'ready' && (
            <span
              className={`text-[12px] font-semibold whitespace-nowrap shrink-0 ${sevStyle.textClass}`}
            >
              {item.severityLabel}
            </span>
          )}
        </div>

        {isLoading && item.durationMinutes === 0 ? (
          <div className="flex items-baseline justify-between gap-2 pt-1">
            <div className="h-6 w-20 bg-light-surface-container-low rounded animate-pulse" />
            <div className="h-4 w-24 bg-light-surface-container-low rounded animate-pulse" />
          </div>
        ) : item.status === 'error' ? (
          <p className="text-[13px] text-light-on-surface-variant pt-1">
            {item.errorMessage || 'Мэдээлэл татаж чадсангүй.'}
          </p>
        ) : (
          <div className="flex flex-col gap-1 pt-0.5 border-t border-light-outline-variant/50">
            <div className="flex items-baseline justify-between gap-2 pt-1.5">
              <span className="text-[22px] font-semibold tabular-nums leading-none text-light-on-surface">
                {item.durationMinutes} мин
              </span>
              <span className="text-[12px] text-light-on-surface-variant tabular-nums whitespace-nowrap">
                {formatDistanceKm(item.distanceMeters)}
                {item.delayMinutes > 0 ? ` · +${item.delayMinutes} мин` : ' · Хэвийн'}
              </span>
            </div>
            <p className="text-[12px] text-light-on-surface-variant tabular-nums">
              {item.delayMinutes > 0
                ? `Ердийн үед ${item.normalMinutes} мин явна`
                : 'Одоогоор нэмэлт сааталгүй байна'}
            </p>
          </div>
        )}
      </button>
    );
  };

  if (!hasApiKey && isMapsConfigLoading) {
    return (
      <section className="bg-white/95 border border-light-outline-variant rounded-2xl p-6 flex items-center gap-3 text-[14px] text-light-on-surface-variant">
        <Icon name="sync" className="text-[20px] text-light-primary animate-spin shrink-0" />
        <span>Google Maps ачаалж байна...</span>
      </section>
    );
  }

  if (!hasApiKey) {
    return (
      <section className="bg-white/95 border border-light-outline-variant rounded-2xl p-6 flex flex-col gap-2">
        <h2 className="text-[17px] font-semibold text-light-on-surface">
          Google Maps идэвхжээгүй байна
        </h2>
        <p className="text-[14px] text-light-on-surface-variant leading-relaxed">
          Замын хөдөлгөөний шууд мэдээлэл болон газрын зургийг харуулахын тулд Vercel дээр{' '}
          <code className="px-1.5 py-0.5 rounded bg-light-surface-container-low text-light-on-surface text-[13px] font-mono">
            GOOGLE_MAPS_API_KEY
          </code>{' '}
          орчны хувьсагчийг тохируулж дахин deploy хийнэ үү (Google Cloud дээр HTTP referrer хязгаарлалтад энэ домайныг нэмсэн эсэхээ шалгаарай).
        </p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Control Strip: Location + 30-min Auto-Refresh Countdown + Manual Refresh */}
      <section className="bg-white/95 border border-light-outline-variant/80 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-light-on-surface min-w-0">
            <Icon name="my_location" className="text-[18px] text-light-primary shrink-0" />
            <span className="truncate">{originLabel}</span>
          </div>
          <p className="text-[12px] text-light-on-surface-variant tabular-nums">
            {quotaExceeded
              ? 'Google Maps өдрийн хязгаарт хүрсэн тул автомат шинэчлэлт түр зогссон'
              : `30 мин тутам автоматаар шинэчилнэ · ${lastUpdatedAt ? `Шинэчилсэн ${formatTimeHHMM(lastUpdatedAt)}` : 'Ачаалж байна'} · Дараагийнх ${formatCountdownMMSS(nextRefreshMs)}`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={locateUser}
            disabled={isLocating}
            className="min-h-[40px] px-3.5 rounded-xl bg-light-surface-container-low hover:bg-light-primary-container text-[13px] font-medium text-light-on-surface flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Icon
              name={isLocating ? 'sync' : 'near_me'}
              className={`text-[17px] text-light-primary ${isLocating ? 'animate-spin' : ''}`}
            />
            <span>{isUsingUserLocation ? 'Байршил шинэчлэх' : 'Миний байршил'}</span>
          </button>

          <button
            type="button"
            onClick={refreshTraffic}
            disabled={isRefreshing}
            className="min-h-[40px] px-3.5 rounded-xl bg-light-primary text-white text-[13px] font-medium hover:opacity-95 flex items-center gap-1.5 transition-opacity whitespace-nowrap disabled:opacity-50"
          >
            <Icon
              name="refresh"
              className={`text-[17px] ${isRefreshing ? 'animate-spin' : ''}`}
            />
            <span>{isRefreshing ? 'Шинэчилж...' : 'Шинэчлэх'}</span>
          </button>
        </div>
      </section>

      {locationNotice && (
        <p className="text-[13px] text-light-on-surface-variant px-1 -mt-2">{locationNotice}</p>
      )}

      {trafficError && (
        <div className="bg-white/95 border border-aqi-unhealthy/60 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-[13px] text-light-on-surface">
          <span>{trafficError}</span>
          <button
            type="button"
            onClick={refreshTraffic}
            className="font-semibold text-light-primary hover:underline whitespace-nowrap shrink-0"
          >
            Дахин оролдох
          </button>
        </div>
      )}

      {/* Main Split: Live Traffic Map + 4-Direction Advisory Grid */}
      <div className={compact ? 'flex flex-col gap-4' : 'grid grid-cols-12 gap-5 items-start'}>
        <div className={compact ? 'flex flex-col gap-2' : 'col-span-7 flex flex-col gap-2'}>
          <GoogleTrafficMap
            center={origin}
            zoom={12}
            stations={stations}
            selectedStationId={selectedStationId}
            onSelectStation={(st) => {
              onSelectStation(st);
              computeCustomDestination({
                id: `station_${st.id}`,
                name: st.name,
                address: st.district,
                lat: st.lat,
                lng: st.lng,
              });
            }}
            userLocation={origin}
            showTrafficLayer={showTrafficLayer}
            activeRoute={activeRouteOverlay}
            compactMarkers={compact}
            heightClass={compact ? 'h-72' : 'h-[460px]'}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] pt-0.5">
            <button
              type="button"
              aria-pressed={showTrafficLayer}
              onClick={() => setShowTrafficLayer(!showTrafficLayer)}
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border transition-colors whitespace-nowrap ${
                showTrafficLayer
                  ? 'bg-light-primary text-white border-light-primary font-medium'
                  : 'bg-white text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface'
              }`}
            >
              <Icon name="traffic" className="text-[16px]" />
              <span>{showTrafficLayer ? 'Замын давхарга асаалттай' : 'Замын давхарга асаах'}</span>
            </button>

            <div className="flex items-center gap-3 text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-1 rounded-full bg-[#16A34A]" aria-hidden="true" />
                Чөлөөтэй
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-1 rounded-full bg-[#D97706]" aria-hidden="true" />
                Дунд
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-1 rounded-full bg-[#DC2626]" aria-hidden="true" />
                Түгжрэлтэй
              </span>
            </div>
          </div>
        </div>

        {/* Directional Summary Column */}
        <div className={compact ? 'flex flex-col gap-3' : 'col-span-5 flex flex-col gap-3'}>
          {summaryRecommendation && (
            <div className="bg-white/95 border border-light-outline-variant/80 rounded-2xl p-4 flex flex-col gap-1">
              <span className="text-[12px] font-medium text-light-on-surface-variant">
                Одоогийн зүг бүрийн зөвлөмж
              </span>
              <p className="text-[14px] text-light-on-surface leading-snug">
                <strong className="font-semibold text-[#1E5631]">
                  {summaryRecommendation.clearest.directionPhrase} ({summaryRecommendation.clearest.destinationName})
                </strong>{' '}
                хамгийн чөлөөтэй — {summaryRecommendation.clearest.durationMinutes} мин.{' '}
                {summaryRecommendation.busiest.direction !==
                  summaryRecommendation.clearest.direction && (
                  <>
                    <strong className="font-semibold text-[#7F1D1D]">
                      {summaryRecommendation.busiest.directionPhrase} ({summaryRecommendation.busiest.destinationName})
                    </strong>{' '}
                    илүү ачаалалтай — {summaryRecommendation.busiest.durationMinutes} мин
                    {summaryRecommendation.busiest.delayMinutes > 0
                      ? ` (+${summaryRecommendation.busiest.delayMinutes} мин саатал)`
                      : ''}
                    .
                  </>
                )}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
            {directions.map(renderDirectionCard)}
          </div>
        </div>
      </div>

      {/* Custom Destination ETA Checker */}
      <section className="bg-white/95 border border-light-outline-variant/80 rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[16px] font-semibold text-light-on-surface">
            Өөр газар руу явбал хэр удаж очих вэ?
          </h2>
          <p className="text-[13px] text-light-on-surface-variant">
            Байршил хайх эсвэл доорх цэгүүдээс сонгож шууд түгжрэл, очих хугацааг шалгана уу.
          </p>
        </div>

        <PlaceSearchInput
          biasCenter={origin}
          onSelectPlace={(place) => {
            computeCustomDestination(place);
          }}
        />

        {/* Quick Station Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {stations.map((st) => {
            const isActive = activeCustomRoute?.id === `station_${st.id}`;
            return (
              <button
                key={st.id}
                type="button"
                aria-pressed={isActive}
                onClick={() =>
                  computeCustomDestination({
                    id: `station_${st.id}`,
                    name: st.name,
                    address: st.district,
                    lat: st.lat,
                    lng: st.lng,
                  })
                }
                className={`min-h-[34px] px-3 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-light-primary text-white'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {st.name}
              </button>
            );
          })}
        </div>

        {/* Active Custom Route Result */}
        {activeCustomRoute && (
          <div className="border-t border-light-outline-variant/60 pt-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[16px] font-semibold text-light-on-surface">
                  {activeCustomRoute.destinationName}
                </span>
                {activeCustomRoute.status === 'ready' && (
                  <span
                    className={`text-[13px] font-semibold ${SEVERITY_STYLES[activeCustomRoute.severity].textClass}`}
                  >
                    {activeCustomRoute.severityLabel}
                  </span>
                )}
              </div>

              {activeCustomRoute.status === 'loading' ? (
                <p className="text-[13px] text-light-on-surface-variant">
                  Түгжрэл болон очих хугацааг тооцож байна...
                </p>
              ) : activeCustomRoute.status === 'error' ? (
                <p className="text-[13px] text-light-on-surface-variant">
                  {activeCustomRoute.errorMessage}
                </p>
              ) : (
                <p className="text-[14px] text-light-on-surface tabular-nums">
                  Одоо явбал <strong>{activeCustomRoute.durationMinutes} мин</strong>
                  {' · '}
                  {formatDistanceKm(activeCustomRoute.distanceMeters)}
                  {' · '}
                  {activeCustomRoute.delayMinutes > 0
                    ? `ердийн ${activeCustomRoute.normalMinutes} мин (+${activeCustomRoute.delayMinutes} мин саатал)`
                    : 'нэмэлт сааталгүй'}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeCustomRoute.status === 'ready' && (
                <button
                  type="button"
                  onClick={() =>
                    saveDestination({
                      id: activeCustomRoute.id,
                      name: activeCustomRoute.destinationName,
                      address: activeCustomRoute.destinationAddress,
                      lat: activeCustomRoute.destination.lat,
                      lng: activeCustomRoute.destination.lng,
                    })
                  }
                  className="min-h-[36px] px-3 rounded-lg bg-light-surface-container-low hover:bg-light-primary-container text-[12px] font-medium text-light-on-surface flex items-center gap-1 whitespace-nowrap"
                >
                  <Icon name="bookmark_add" className="text-[16px] text-light-primary" />
                  <span>Хадгалах</span>
                </button>
              )}
              <button
                type="button"
                onClick={clearCustomRoute}
                className="min-h-[36px] px-3 rounded-lg text-[12px] font-medium text-light-on-surface-variant hover:text-light-on-surface whitespace-nowrap"
              >
                Хаах
              </button>
            </div>
          </div>
        )}

        {/* Saved Destinations (localStorage) */}
        {savedDestinations.length > 0 && (
          <div className="border-t border-light-outline-variant/60 pt-3 flex flex-col gap-2">
            <span className="text-[12px] font-medium text-light-on-surface-variant">
              Хадгалсан чиглэлүүд
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {savedDestinations.map((dest) => (
                <div
                  key={dest.id}
                  className="inline-flex items-center gap-1 bg-light-surface-container-low rounded-lg pl-3 pr-1 py-1 text-[12px]"
                >
                  <button
                    type="button"
                    onClick={() => computeCustomDestination(dest)}
                    className="font-medium text-light-on-surface hover:text-light-primary whitespace-nowrap"
                  >
                    {dest.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSavedDestination(dest.id)}
                    aria-label={`${dest.name} устгах`}
                    className="w-6 h-6 rounded flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface"
                  >
                    <Icon name="close" className="text-[14px]" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <p className="text-[12px] text-light-on-surface-variant px-1">
        Замын хөдөлгөөний мэдээллийг Google Maps Platform-аас авч 30 минут кэшилж, 30 минут тутам шинэчилнэ. Байршил таны хөтөчөөс зөвхөн тухайн мөчийн тооцоололд ашиглагдана.
      </p>
    </div>
  );
};
