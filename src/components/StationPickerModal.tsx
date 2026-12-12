import React, { useEffect } from 'react';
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

export const StationPickerModal: React.FC<StationPickerModalProps> = ({
  isOpen,
  stations,
  selectedStationId,
  onSelectStation,
  onLocateMe,
  isLocating,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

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
        className="w-full sm:max-w-md max-h-[82vh] bg-white rounded-t-3xl sm:rounded-2xl border border-light-outline-variant p-5 flex flex-col gap-3 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-1">
          <h2 id="station-picker-title" className="text-[17px] font-semibold text-light-on-surface">
            Станц сонгох
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Хаах"
            className="w-10 h-10 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onLocateMe();
            onClose();
          }}
          disabled={isLocating}
          className="w-full px-4 py-2.5 rounded-xl bg-light-surface-container-low hover:bg-light-primary-container text-light-primary text-[13px] font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60"
        >
          <Icon
            name={isLocating ? 'sync' : 'my_location'}
            className={`text-[18px] ${isLocating ? 'animate-spin' : ''}`}
          />
          <span>Миний байршил (хамгийн ойр станц)</span>
        </button>

        <div className="flex flex-col gap-2 overflow-y-auto pr-0.5">
          {stations.map((station) => {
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
                className={`w-full text-left rounded-xl px-4 py-3 flex items-center justify-between gap-3 border transition-colors ${
                  isSelected
                    ? 'bg-light-surface-container-lowest border-light-primary'
                    : 'bg-light-surface-container-low/60 border-light-outline-variant/60 hover:bg-light-surface-container-low'
                }`}
              >
                <div className="flex flex-col">
                  <span className="text-[15px] font-semibold text-light-on-surface">{station.name}</span>
                  <span className="text-[12px] text-light-on-surface-variant">
                    {station.district} • {station.level}
                  </span>
                </div>
                <span
                  className={`text-[14px] font-medium tabular-nums ${tokens.bgClass} ${tokens.textClass} px-3 py-1 rounded-full shrink-0`}
                >
                  {station.aqi}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
