'use client';

import React, { useEffect, useState } from 'react';
import { useAccess } from './access-context';

export interface GeocodedPlace {
  name: string;
  latitude: number;
  longitude: number;
  timeZone: string;
}

interface LocationSearchProps {
  onSelect: (place: GeocodedPlace) => void;
}

export function LocationSearch({ onSelect }: LocationSearchProps) {
  const [query, setQuery] = useState('');
  const { authFetch } = useAccess();
  const [results, setResults] = useState<GeocodedPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await authFetch(`/api/location/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Place search failed.');
        setResults(payload.results as GeocodedPlace[]);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setResults([]);
        setError(cause instanceof Error ? cause.message : 'Place search failed.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 700);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, authFetch]);

  return (
    <div className="location-search">
      <label htmlFor="regional-location-search">Search for a place</label>
      <input
        id="regional-location-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="City, town, region, or country"
        autoComplete="off"
      />
      {loading && <p className="location-note">Searching places…</p>}
      {error && <p className="location-error">{error}</p>}
      {!loading && query.trim().length >= 2 && !error && results.length === 0 && (
        <p className="location-note">No matching places found.</p>
      )}
      {results.length > 0 && (
        <ul className="location-search-results">
          {results.map((place) => (
            <li key={`${place.latitude},${place.longitude}`}>
              <button type="button" onClick={() => onSelect(place)}>
                <span>{place.name}</span>
                <small>
                  {place.latitude.toFixed(4)}, {place.longitude.toFixed(4)} · {place.timeZone}
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="location-note">
        Place results by <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>.
      </p>
    </div>
  );
}
