import React, { useEffect, useId, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPin, X } from 'lucide-react';
import { LatLngPoint } from '../utils/weatherRouteUtils';

export interface SelectedPlaceValue {
  label: string;
  coords?: LatLngPoint;
}

interface PlaceSearchInputProps {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  onSelectPlace: (place: SelectedPlaceValue) => void;
  accentColor?: 'teal' | 'slate';
}

export const PlaceSearchInput: React.FC<PlaceSearchInputProps> = ({
  id,
  label,
  placeholder,
  value,
  onChangeText,
  onSelectPlace,
  accentColor = 'teal',
}) => {
  const placesLib = useMapsLibrary('places');
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const userTypedRef = useRef(false);

  const [suggestions, setSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!placesLib || !userTypedRef.current) return;
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        setIsLoading(true);
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['in'],
        });
        setSuggestions(res.suggestions || []);
        setIsOpen((res.suggestions || []).length > 0);
      } catch (err: unknown) {
        const msg = String(err);
        if (msg.includes('OVER_QUERY_LIMIT') || msg.includes('RESOURCE_EXHAUSTED')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSuggestions([]);
      } finally {
        setIsLoading(false);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [placesLib, value]);

  const handlePickSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!placesLib || !suggestion.placePrediction) return;
    const displayText = suggestion.placePrediction.text.text;
    userTypedRef.current = false;
    onChangeText(displayText);
    setIsOpen(false);
    setSuggestions([]);

    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location'],
      });
      const loc = place.location;
      const finalLabel = place.formattedAddress || place.displayName || displayText;
      userTypedRef.current = false;
      onSelectPlace({
        label: finalLabel,
        coords: loc ? { lat: loc.lat(), lng: loc.lng() } : undefined,
      });
    } catch (err: unknown) {
      const msg = String(err);
      if (msg.includes('OVER_QUERY_LIMIT') || msg.includes('RESOURCE_EXHAUSTED')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      onSelectPlace({ label: displayText });
    } finally {
      sessionTokenRef.current = null;
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-slate-600 mb-1"
      >
        {label}
      </label>
      <div className="relative">
        <MapPin
          className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
            accentColor === 'teal' ? 'text-teal-700' : 'text-slate-500'
          }`}
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          value={value}
          onChange={(e) => {
            userTypedRef.current = true;
            onChangeText(e.target.value);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIsOpen(false);
          }}
          placeholder={placeholder}
          className="w-full h-10 pl-9 pr-8 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              userTypedRef.current = false;
              onChangeText('');
              setSuggestions([]);
              setIsOpen(false);
            }}
            aria-label={`Clear ${label}`}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {isOpen && suggestions.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute z-40 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100"
        >
          {suggestions.map((suggestion, index) => {
            const text = suggestion.placePrediction?.text.text || '';
            return (
              <li key={`${text}-${index}`} role="option" aria-selected={false}>
                <button
                  type="button"
                  onClick={() => void handlePickSuggestion(suggestion)}
                  className="w-full px-3 py-2 text-left text-xs sm:text-sm text-slate-800 hover:bg-teal-50 hover:text-teal-900 transition-colors flex items-start gap-2"
                >
                  <MapPin
                    className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {isLoading && (
        <span className="sr-only" role="status">
          Loading Indian place suggestions
        </span>
      )}
    </div>
  );
};
