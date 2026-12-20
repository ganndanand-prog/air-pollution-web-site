import React, { useEffect, useMemo, useState } from 'react';
import { StationData, getAqiVisualTokens } from '../data/airQualityData';
import { Icon } from './Icon';

interface StationPickerModalProps {
  isOpen: boolean;
  stations: StationData[];
  selectedStationId: string;
  onSelectStation: (station: StationData) => void;
  onLocateMe: () => void;
  isLocating: boolean;
  onClose: () => void;
}

type SortMode = 'cleanest' | 'dirtiest' | 'name';

export const StationPickerModal: React.FC<StationPickerModalProps> = ({
  isOpen,
  stations,
  selectedStationId,
  onSelectStation,
  onLocateMe,
  isLocating,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('cleanest');

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const filteredStations = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const list = trimmed
      ? stations.filter(
          (s) =>
            s.name.toLowerCase().includes(trimmed) ||
            s.district.toLowerCase().includes(trimmed) ||
            s.level.toLowerCase().includes(trimmed)
        )
      : [...stations];

    if (sortMode === 'cleanest') {
      list.sort((a, b) => a.aqi - b.aqi);
    } else if (sortMode === 'dirtiest') {
      list.sort((a, b) => b.aqi - a.aqi);
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name, 'mn'));
    }
    return list;
  }, [stations, query, sortMode]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="station-picker-title"
    >
      <div
        className="w-full sm:max-w-md max-h-[85vh] bg-white rounded-t-3xl sm:rounded-2xl border border-light-outline-variant px-5 pt-3 pb-5 sm:p-5 flex flex-col gap-3 shadow-lg pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="sm:hidden w-10 h-1 rounded-full bg-light-outline-variant mx-auto"
          aria-hidden="true"
        />

        <div className="flex items-center justify-between gap-2">
          <div>
            <h2
              id="station-picker-title"
              className="text-[17px] font-semibold text-light-on-surface"
            >
              Станц сонгох
            </h2>
            <p className="text-[12px] text-light-on-surface-variant tabular-nums">
              Нийт {stations.length} станц
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Хаах"
            className="min-w-[44px] min-h-[44px] -mr-1 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        {/* Search input + Locate Me */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Icon
              name="search"
              className="text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Станц, дүүрэг хайх..."
              aria-label="Станц, дүүрэг хайх"
              className="w-full h-11 pl-9 pr-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant/60 text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant/80 focus:bg-white focus:border-light-primary focus:outline-none transition-colors"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onLocateMe();
              onClose();
            }}
            disabled={isLocating}
            aria-label="Миний байршлаар хамгийн ойр станц олох"
            title="Миний байршил"
            className="min-w-[44px] h-11 px-3 rounded-xl bg-light-primary text-white text-[13px] font-medium flex items-center justify-center gap-1.5 hover:bg-light-primary/90 transition-colors shrink-0 disabled:opacity-60"
          >
            <Icon
              name={isLocating ? 'sync' : 'my_location'}
              className={`text-[18px] ${isLocating ? 'animate-spin' : ''}`}
            />
            <span className="hidden sm:inline whitespace-nowrap">Ойр</span>
          </button>
        </div>

        {/* Segmented Sort Control */}
        <div
          role="group"
          aria-label="Станц эрэмбэлэх"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-light-surface-container-low"
        >
          {(
            [
              { id: 'cleanest', label: 'Цэвэр эхэнд' },
              { id: 'dirtiest', label: 'Бохир эхэнд' },
              { id: 'name', label: 'Нэрээр' },
            ] as { id: SortMode; label: string }[]
          ).map((option) => {
            const active = sortMode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSortMode(option.id)}
                className={`min-h-[36px] px-2 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-white text-light-on-surface shadow-xs'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {/* Station List */}
        <div className="flex flex-col divide-y divide-light-outline-variant/60 overflow-y-auto pr-0.5 border-t border-light-outline-variant/60">
          {filteredStations.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <p className="text-[14px] text-light-on-surface-variant">
                «{query}» гэсэн станц олдсонгүй.
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="min-h-[36px] px-3 rounded-lg text-[13px] font-medium text-light-primary hover:bg-light-surface-container-low"
              >
                Хайлтыг цэвэрлэх
              </button>
            </div>
          ) : (
            filteredStations.map((station) => {
              const tokens = getAqiVisualTokens(station.aqi);
              const isSelected = station.id === selectedStationId;
              return (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => {
                    onSelectStation(station);
                    onClose();
                  }}
                  aria-pressed={isSelected}
                  className={`w-full text-left px-3 py-3 min-h-[60px] flex items-center justify-between gap-3 transition-colors rounded-xl ${
                    isSelected
                      ? 'bg-light-primary/8'
                      : 'hover:bg-light-surface-container-low/70'
                  }`}
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-[15px] font-semibold text-light-on-surface truncate flex items-center gap-1.5">
                      {station.name}
                      {isSelected && (
                        <Icon name="check" className="text-[16px] text-light-primary shrink-0" />
                      )}
                    </span>
                    <span className="text-[12px] text-light-on-surface-variant truncate">
                      {station.district} · {station.level}
                    </span>
                  </div>
                  <span
                    className={`min-w-[48px] text-center text-[14px] font-semibold tabular-nums ${tokens.bgClass} ${tokens.textClass} px-2.5 py-1 rounded-lg shrink-0`}
                  >
                    {station.aqi}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
