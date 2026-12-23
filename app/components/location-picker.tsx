'use client';

/**
 * Location Picker (redesign Point 4)
 * ==================================
 * Changing the location updates the civil-date zone, local sunrise/sunset,
 * moonrise/moonset, local event times, and visibility notes. Presets are
 * labelled data; custom coordinates are validated before they are applied.
 */

import React, { useEffect, useState } from 'react';
import type { AppLocation } from '@lib/local-sky';
import { detectDeviceLocation } from '../lib/device-location';
import { LocationSearch, type GeocodedPlace } from './location-search';

interface LocationPickerProps {
  location: AppLocation;
  onChange: (location: AppLocation) => void;
}

/** Validate an IANA zone by asking Intl; returns error text or null. */
function validateTimeZone(tz: string): string | null {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return null;
  } catch {
    return `"${tz}" is not a valid IANA time zone`;
  }
}

export function LocationPicker({ location, onChange }: LocationPickerProps) {
  const [open, setOpen] = useState(false);
  const [lat, setLat] = useState(location.latitude?.toString() ?? '');
  const [lng, setLng] = useState(location.longitude?.toString() ?? '');
  const [tz, setTz] = useState(location.timeZone);
  const [customName, setCustomName] = useState('Custom location');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    setLat(location.latitude?.toString() ?? '');
    setLng(location.longitude?.toString() ?? '');
    setTz(location.timeZone);
    setCustomName(location.name);
  }, [location]);

  /** Read coordinates from the browser without sending them to a geocoder. */
  async function handleDetectLocation() {
    setLocating(true);
    setError(null);
    try {
      const detectedLocation = await detectDeviceLocation();
      setLat(detectedLocation.latitude?.toFixed(4) ?? '');
      setLng(detectedLocation.longitude?.toFixed(4) ?? '');
      setTz(detectedLocation.timeZone);
      setCustomName(detectedLocation.name);
      setError(null);
      onChange(detectedLocation);
    } catch (err: unknown) {
      const message =
        typeof err === 'object' && err !== null && 'message' in err
          ? String(err.message)
          : 'Location could not be determined.';
      setError(`Location detection failed: ${message}`);
    } finally {
      setLocating(false);
    }
  }

  const applyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    if (!lat.trim() || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      setError('Latitude must be a number between −90 and 90.');
      return;
    }
    if (!lng.trim() || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      setError('Longitude must be a number between −180 and 180.');
      return;
    }
    const tzError = validateTimeZone(tz.trim());
    if (tzError) {
      setError(tzError);
      return;
    }
    setError(null);
    onChange({ name: customName.trim() || 'Custom location', latitude, longitude, timeZone: tz.trim() });
    setOpen(false);
  };

  return (
    <div className="location-picker">
      <div className="location-current">
        <span className="location-label">Location</span>
        <span className="location-name" title={`Time zone: ${location.timeZone}`}>
        📍 {location.name}
        {location.latitude !== null && location.longitude !== null
          ? ` · ${location.timeZone}`
          : ` · ${location.timeZone} (coordinates unavailable)`}
        </span>
        <button type="button" className="nav-btn" onClick={() => setOpen((v) => !v)}>
          {open ? 'Close' : 'Change'}
        </button>
        <button
          type="button"
          className="nav-btn"
          onClick={handleDetectLocation}
          disabled={locating}
          style={{
            marginLeft: '0.5rem',
            fontSize: '0.75rem',
            padding: '0.45rem 0.8rem',
          }}
        >
          {locating ? 'Locating…' : '📍 Detect my location'}
        </button>
      </div>

      {open && (
        <div className="location-options">
          <LocationSearch
            onSelect={(place: GeocodedPlace) => {
              const selected: AppLocation = {
                name: place.name,
                latitude: place.latitude,
                longitude: place.longitude,
                timeZone: place.timeZone,
              };
              setLat(String(place.latitude));
              setLng(String(place.longitude));
              setTz(place.timeZone);
              setCustomName(place.name);
              setError(null);
              onChange(selected);
              setOpen(false);
            }}
          />
          <form className="location-custom" onSubmit={applyCustom}>
            <div className="input-row">
              <div className="input-item">
                <label>Name</label>
                <input type="text" value={customName} onChange={(e) => setCustomName(e.target.value)} />
              </div>
              <div className="input-item">
                <label>Time zone (IANA)</label>
                <input type="text" value={tz} onChange={(e) => setTz(e.target.value)} />
              </div>
            </div>
            <div className="input-row">
              <div className="input-item">
                <label>Latitude (°)</label>
                <input type="number" step="0.0001" min={-90} max={90} required value={lat} onChange={(e) => setLat(e.target.value)} />
              </div>
              <div className="input-item">
                <label>Longitude (°)</label>
                <input type="number" step="0.0001" min={-180} max={180} required value={lng} onChange={(e) => setLng(e.target.value)} />
              </div>
            </div>
            {error && <p className="location-error">{error}</p>}
            <button type="submit" className="search-btn">
              Apply location
            </button>
          </form>

          <p className="location-note">
                The time zone drives local date/time formatting; coordinates drive rise/set and visibility.
                Place search sends the search text to OpenStreetMap. Device coordinates are not sent for geocoding.
          </p>
        </div>
      )}
    </div>
  );
}