import React, { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { LatLngPoint, isQuotaError } from '../data/trafficTypes';

interface PlaceSearchInputProps {
  biasCenter: LatLngPoint;
  onSelectPlace: (place: {
    id: string;
    name: string;
    address?: string;
    lat: number;
    lng: number;
  }) => void;
  placeholder?: string;
}

interface SelectEventDetail {
  placePrediction?: {
    toPlace: () => google.maps.places.Place;
  };
}

/**
 * Imperatively mounts the modern Google Maps PlaceAutocompleteElement
 * (never uses legacy google.maps.places.Autocomplete or JSX object props).
 */
export const PlaceSearchInput: React.FC<PlaceSearchInputProps> = ({
  biasCenter,
  onSelectPlace,
  placeholder = 'Очих газраа хайх (ж: Зайсан, УИД, 3-р хороолол)...',
}) => {
  const placesLib = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectPlace);
  useEffect(() => {
    onSelectRef.current = onSelectPlace;
  });

  const biasLat = biasCenter.lat;
  const biasLng = biasCenter.lng;

  const widgetRef = useRef<
    (HTMLElement & { locationBias?: { center: { lat: number; lng: number }; radius: number } }) | null
  >(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!placesLib || !container) return;

    const AutocompleteCtor = (
      placesLib as unknown as {
        PlaceAutocompleteElement?: new (options?: Record<string, unknown>) => HTMLElement & {
          locationBias?: { center: { lat: number; lng: number }; radius: number };
        };
      }
    ).PlaceAutocompleteElement;

    if (!AutocompleteCtor) return;

    const widget = new AutocompleteCtor({
      locationBias: {
        center: { lat: biasLat, lng: biasLng },
        radius: 30000,
      },
    });
    widget.setAttribute('placeholder', placeholder);
    widget.style.width = '100%';
    widget.style.display = 'block';
    widgetRef.current = widget;

    const handleSelect = async (evt: Event) => {
      try {
        const selectEvt = evt as unknown as SelectEventDetail;
        const prediction = selectEvt.placePrediction;
        if (!prediction) return;
        const place = prediction.toPlace();
        await place.fetchFields({ fields: ['id', 'displayName', 'formattedAddress', 'location'] });
        const loc = place.location;
        if (!loc) return;
        onSelectRef.current({
          id: place.id || `place_${loc.lat().toFixed(4)}_${loc.lng().toFixed(4)}`,
          name: place.displayName || place.formattedAddress || 'Сонгосон байршил',
          address: place.formattedAddress || undefined,
          lat: loc.lat(),
          lng: loc.lng(),
        });
      } catch (err: unknown) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Place selection failed:', err);
      }
    };

    widget.addEventListener('gmp-select', handleSelect);
    container.innerHTML = '';
    container.appendChild(widget);

    return () => {
      widget.removeEventListener('gmp-select', handleSelect);
      if (container.contains(widget)) {
        container.removeChild(widget);
      }
      widgetRef.current = null;
    };
  // Only instantiate the widget once per placesLib lifecycle
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placesLib]);

  useEffect(() => {
    const widget = widgetRef.current;
    if (!widget) return;
    widget.locationBias = {
      center: { lat: biasLat, lng: biasLng },
      radius: 30000,
    };
  }, [biasLat, biasLng]);

  useEffect(() => {
    const widget = widgetRef.current;
    if (!widget) return;
    widget.setAttribute('placeholder', placeholder);
  }, [placeholder]);

  return (
    <div
      ref={containerRef}
      className="w-full min-h-[44px] rounded-xl border border-light-outline-variant bg-white px-1 py-0.5 flex items-center text-[14px]"
    />
  );
};
