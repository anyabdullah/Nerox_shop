import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  ControlPosition,
  Map as GoogleMap,
  MapControl,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import { Crosshair, ExternalLink, Loader2, MapPin, Navigation } from 'lucide-react';

export interface SelectedDeliveryLocation {
  lat: number;
  lng: number;
  label: string;
  address?: string;
  city?: string;
  postalCode?: string;
}

interface DeliveryLocationPickerProps {
  value: {
    lat?: number;
    lng?: number;
    label?: string;
  };
  onChange: (location: SelectedDeliveryLocation) => void;
}

const DEFAULT_CENTER = { lat: 31.5204, lng: 74.3587 }; // Lahore default; pan on GPS or search

interface AddressComponentLike {
  types: string[];
  longText?: string | null;
  shortText?: string | null;
}

interface PlaceLike {
  fetchFields: (opts: { fields: string[] }) => Promise<unknown>;
  location?: { lat: () => number; lng: () => number } | null;
  viewport?: unknown;
  displayName?: string | null;
  formattedAddress?: string | null;
  addressComponents?: AddressComponentLike[];
}

interface GmpSelectEvent extends Event {
  placePrediction?: {
    toPlace: () => PlaceLike;
  };
}

function getAddressComponent(
  components: AddressComponentLike[] | undefined,
  types: string[]
): string {
  if (!components) return '';
  const match = components.find((c) => types.some((t) => c.types.includes(t)));
  return match?.longText || match?.shortText || '';
}

function dispatchQuotaIfNeeded(err: unknown) {
  const text = String((err as { message?: string; status?: number })?.message || err || '');
  const status = (err as { status?: number })?.status;
  if (
    status === 429 ||
    /OverQuotaMapError|QuotaExceededError|RESOURCE_EXHAUSTED|quota/i.test(text)
  ) {
    window.dispatchEvent(new Event('gmp-quota-exceeded'));
  }
}

interface PlaceSearchControlProps {
  onPlacePicked: (location: SelectedDeliveryLocation) => void;
}

function PlaceSearchControl({ onPlacePicked }: PlaceSearchControlProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const callbackRef = useRef(onPlacePicked);
  callbackRef.current = onPlacePicked;

  useEffect(() => {
    if (!map || !placesLib || !containerRef.current) return;

    const host = containerRef.current;
    host.innerHTML = '';

    const autocomplete = new placesLib.PlaceAutocompleteElement({});
    autocomplete.style.width = '100%';
    autocomplete.style.maxWidth = '340px';
    autocomplete.style.colorScheme = 'dark';
    autocomplete.setAttribute('aria-label', 'Search delivery address on Google Maps');
    host.appendChild(autocomplete);

    const syncBounds = () => {
      const boundsJson = map.getBounds()?.toJSON();
      if (boundsJson) {
        autocomplete.locationBias = boundsJson;
      }
    };

    syncBounds();
    const boundsListener = map.addListener('bounds_changed', syncBounds);

    const handleSelect = async (evt: Event) => {
      const selectEvt = evt as GmpSelectEvent;
      if (!selectEvt.placePrediction) return;
      try {
        const place = selectEvt.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['location', 'viewport', 'displayName', 'formattedAddress', 'addressComponents'],
        });

        const loc = place.location;
        if (!loc) return;

        const lat = loc.lat();
        const lng = loc.lng();
        const components = place.addressComponents;
        const streetNumber = getAddressComponent(components, ['street_number']);
        const route = getAddressComponent(components, ['route']);
        const sublocality = getAddressComponent(components, ['sublocality_level_1', 'neighborhood']);
        const city =
          getAddressComponent(components, ['locality']) ||
          getAddressComponent(components, ['administrative_area_level_2']) ||
          getAddressComponent(components, ['administrative_area_level_1']);
        const postalCode = getAddressComponent(components, ['postal_code']);
        const formatted = place.formattedAddress || place.displayName || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        const streetLine = [streetNumber, route].filter(Boolean).join(' ') || sublocality || place.displayName || formatted;

        if (place.viewport) {
          map.fitBounds(place.viewport as Parameters<typeof map.fitBounds>[0]);
        } else {
          map.panTo({ lat, lng });
          map.setZoom(16);
        }

        callbackRef.current({
          lat,
          lng,
          label: formatted,
          address: streetLine,
          city: city || undefined,
          postalCode: postalCode || undefined,
        });
      } catch (err) {
        dispatchQuotaIfNeeded(err);
      }
    };

    autocomplete.addEventListener('gmp-select', handleSelect);

    return () => {
      autocomplete.removeEventListener('gmp-select', handleSelect);
      boundsListener.remove();
      host.innerHTML = '';
    };
  }, [map, placesLib]);

  return (
    <MapControl position={ControlPosition.TOP_LEFT}>
      <div
        ref={containerRef}
        className="m-2.5 w-[240px] sm:w-[320px] rounded-xl shadow-lg overflow-hidden bg-[#0C0D12] border border-white/15"
      />
    </MapControl>
  );
}

interface InnerMapProps {
  value: DeliveryLocationPickerProps['value'];
  onChange: DeliveryLocationPickerProps['onChange'];
  onPanReady: (fn: (lat: number, lng: number) => void) => void;
}

function InnerDeliveryMap({ value, onChange, onPanReady }: InnerMapProps) {
  const map = useMap();
  const hasPin = typeof value.lat === 'number' && typeof value.lng === 'number';
  const pinPos = hasPin ? { lat: value.lat as number, lng: value.lng as number } : DEFAULT_CENTER;

  const panToCoords = useCallback(
    (lat: number, lng: number, zoom = 16) => {
      if (!map) return;
      map.panTo({ lat, lng });
      map.setZoom(zoom);
    },
    [map]
  );

  useEffect(() => {
    onPanReady((lat: number, lng: number) => {
      panToCoords(lat, lng, 16);
    });
  }, [onPanReady, panToCoords]);

  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      const latLng = e.detail?.latLng;
      if (!latLng) return;
      onChange({
        lat: latLng.lat,
        lng: latLng.lng,
        label: `Pinned Location (${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)})`,
      });
    },
    [onChange]
  );

  const handleDragEnd = useCallback(
    (e: { latLng?: { lat: () => number; lng: () => number } | null }) => {
      if (!e.latLng) return;
      const lat = e.latLng.lat();
      const lng = e.latLng.lng();
      onChange({
        lat,
        lng,
        label: `Pinned Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      });
    },
    [onChange]
  );

  return (
    <>
      <PlaceSearchControl onPlacePicked={onChange} />
      <GoogleMap
        defaultCenter={pinPos}
        defaultZoom={hasPin ? 15 : 12}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        colorScheme="DARK"
        disableDefaultUI={false}
        streetViewControl={false}
        mapTypeControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        onClick={handleMapClick}
        className="w-full h-full"
      >
        {hasPin && (
          <AdvancedMarker
            position={pinPos}
            draggable
            title="Delivery location pin"
            onDragEnd={handleDragEnd}
          >
            <div className="flex flex-col items-center -translate-y-1">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#7000FF] to-[#00F0FF] p-[2px] shadow-[0_0_20px_rgba(0,240,255,0.55)]">
                <div className="w-full h-full rounded-full bg-[#0A0B10] flex items-center justify-center">
                  <MapPin className="w-4 h-4 text-[#00F0FF]" />
                </div>
              </div>
              <div className="w-2 h-2 rotate-45 -mt-1 bg-[#00F0FF]" />
            </div>
          </AdvancedMarker>
        )}
      </GoogleMap>
    </>
  );
}

export function DeliveryLocationPicker({ value, onChange }: DeliveryLocationPickerProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const panRef = useRef<((lat: number, lng: number) => void) | null>(null);

  const hasPin = typeof value.lat === 'number' && typeof value.lng === 'number';

  const handleUseLiveLocation = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        panRef.current?.(lat, lng);
        onChange({
          lat,
          lng,
          label: `Live GPS (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        });
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Location permission denied. Search or tap the map to drop your pin.');
        } else {
          setGeoError('Could not fetch GPS location. Search or tap directly on the map.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  if (!apiKey) {
    return (
      <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-[#00F0FF]" />
              Live GPS Delivery Pin
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              Use Live GPS to attach your exact delivery pin, or type your street address above.
            </p>
          </div>
          <button
            type="button"
            onClick={handleUseLiveLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#00F0FF]/40 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/20 text-[11px] font-semibold text-[#00F0FF] transition-colors cursor-pointer disabled:opacity-50"
          >
            {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crosshair className="w-3.5 h-3.5" />}
            <span>{locating ? 'Locating...' : 'Use Live GPS'}</span>
          </button>
        </div>

        {geoError && (
          <p className="text-[11px] text-amber-400 font-medium" role="alert">
            {geoError}
          </p>
        )}

        {hasPin && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
            <div className="min-w-0 flex items-center gap-2 text-[var(--text-primary)]">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate font-medium">
                {value.label || `${(value.lat as number).toFixed(5)}, ${(value.lng as number).toFixed(5)}`}
              </span>
            </div>
            <a
              href={`https://www.google.com/maps?q=${value.lat},${value.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00F0FF] hover:underline shrink-0"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
            <Navigation className="w-3.5 h-3.5 text-[#00F0FF]" />
            Live Delivery Location (Google Maps)
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Search your street, tap the map, or drag the pin for exact doorstep courier delivery.
          </p>
        </div>
        <button
          type="button"
          onClick={handleUseLiveLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#00F0FF]/40 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/20 text-[11px] font-semibold text-[#00F0FF] transition-colors cursor-pointer disabled:opacity-50"
        >
          {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crosshair className="w-3.5 h-3.5" />}
          <span>{locating ? 'Locating...' : 'Use Live GPS'}</span>
        </button>
      </div>

      <div className="relative h-[300px] w-full rounded-xl overflow-hidden border border-[var(--border-strong)] bg-[#0A0B10]">
        <APIProvider apiKey={apiKey} libraries={['places', 'marker']}>
          <InnerDeliveryMap
            value={value}
            onChange={onChange}
            onPanReady={(fn) => {
              panRef.current = fn;
            }}
          />
        </APIProvider>
      </div>

      {geoError && (
        <p className="text-[11px] text-amber-400 font-medium" role="alert">
          {geoError}
        </p>
      )}

      {hasPin ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
          <div className="min-w-0 flex items-center gap-2 text-[var(--text-primary)]">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate font-medium">
              {value.label || `${(value.lat as number).toFixed(5)}, ${(value.lng as number).toFixed(5)}`}
            </span>
          </div>
          <a
            href={`https://www.google.com/maps?q=${value.lat},${value.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00F0FF] hover:underline shrink-0"
          >
            <span>Open in Maps</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      ) : (
        <p className="text-[11px] text-[var(--text-muted)]">
          Optional: pin your exact location so your courier arrives without delays.
        </p>
      )}
    </div>
  );
}
