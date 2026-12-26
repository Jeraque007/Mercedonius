'use client';

/**
 * App Settings Context
 * ====================
 * Session-wide user preferences: observation location, calendar view mode
 * and zodiac system. Held in React state at the root layout, so a change on
 * the Settings page propagates to every page immediately. Deliberately
 * in-memory only — preferences reset on reload (no persistence layer).
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AppLocation } from '@lib/local-sky';
import { detectDeviceLocation, getTimezoneOnlyLocation } from '../lib/device-location';

export type ViewMode = 'dual' | 'gregorian' | 'mercedonius';
export type ZodiacSystem = 'iau' | 'tropical' | 'vedic';

export type LocationStatus = 'detecting' | 'automatic' | 'timezone-only' | 'selected';

interface SettingsContextValue {
  /** Observation location — drives rise/set and local civil-date boundaries. */
  location: AppLocation;
  setLocation: (location: AppLocation) => void;
  locationStatus: LocationStatus;
  locationNotice: string | null;
  /** Calendar grid view mode shown on the calendar page. */
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  /** Zodiac system shown alongside the Sun's position. */
  zodiacSystem: ZodiacSystem;
  setZodiacSystem: (system: ZodiacSystem) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [location, setCurrentLocation] = useState<AppLocation>(() => ({
    ...getTimezoneOnlyLocation('UTC'),
    name: 'Detecting device location',
  }));
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('detecting');
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('dual');
  const [zodiacSystem, setZodiacSystem] = useState<ZodiacSystem>('iau');

  // The installed app opens in the Mercedonius view; the browser opens in dual.
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) setViewMode('mercedonius');
  }, []);

  const setLocation = useCallback((nextLocation: AppLocation) => {
    setCurrentLocation(nextLocation);
    setLocationStatus(
      nextLocation.latitude === null || nextLocation.longitude === null ? 'timezone-only' : 'selected'
    );
    setLocationNotice(null);
  }, []);

  useEffect(() => {
    let active = true;
    const timezoneOnlyLocation = getTimezoneOnlyLocation();
    setCurrentLocation(timezoneOnlyLocation);

    void detectDeviceLocation().then(
      (detectedLocation) => {
        if (!active) return;
        setCurrentLocation(detectedLocation);
        setLocationStatus('automatic');
        setLocationNotice(null);
      },
      (error: unknown) => {
        if (!active) return;
        const reason = error instanceof Error ? error.message : 'Device location could not be determined.';
        setLocationStatus('timezone-only');
        setLocationNotice(`${reason} The device time zone is active; search for a place to enable local sky calculations.`);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      location,
      setLocation,
      locationStatus,
      locationNotice,
      viewMode,
      setViewMode,
      zodiacSystem,
      setZodiacSystem,
    }),
    [location, setLocation, locationStatus, locationNotice, viewMode, zodiacSystem]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/** Read (and update) the app-wide settings. Must be used within SettingsProvider. */
export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a <SettingsProvider>');
  }
  return ctx;
}
