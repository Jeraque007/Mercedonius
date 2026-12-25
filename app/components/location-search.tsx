'use client';

import React, { useEffect, useRef, useState } from 'react';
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

/**
 * Place search. Searches only when the user presses Search (or Enter):
 * OpenStreetMap's Nominatim usage policy forbids search-as-you-type.
 * Not a <form>, because it is also used inside the birth-sky form.
 */
export function LocationSearch({ onSelect }: LocationSearchProps) {
  const [query, setQuery] = useState('');
  const { authFetch } = useAccess();
  const [results, setResults] = useState<GeocodedPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchedFor, setSearchedFor] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const search = async () => {
    const term = query.trim();
    if (term.length < 2) {
      setError('Type at least 2 letters, then press Search.');
      setResults([]);
      return;
    }
    if (loading || term === searchedFor) return;

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const response = await authFetch(`/api/location/search?q=${encodeURIComponent(term)}`, {
        signal: controller.signal,
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Place search failed.');
      setResults(payload.results as GeocodedPlace[]);
      setSearchedFor(term);
    } catch (cause) {
      if (controller.signal.aborted) return;
      setResults([]);
      setError(cause instanceof Error ? cause.message : 'Place search failed.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  return (
    <div className="location-search">
      <label htmlFor="regional-location-search">Search for a place</label>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <input
          id="regional-location-search"
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSearchedFor(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              // Search instead of submitting a surrounding form.
              event.preventDefault();
              void search();
            }
          }}
          placeholder="City, town, region, or country"
          autoComplete="off"
          enterKeyHint="search"
          style={{ flex: 1, minWidth: 0 }}
        />
        <button type="button" className="nav-btn" onClick={() => void search()} disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
        </button>
      </div>
      {error && <p className="location-error">{error}</p>}
      {!loading && searchedFor !== null && !error && results.length === 0 && (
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
