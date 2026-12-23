import tzLookup from '@photostructure/tz-lookup';
import type { AppLocation } from '@lib/local-sky';

export function getDeviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function getTimezoneOnlyLocation(timeZone = getDeviceTimeZone()): AppLocation {
  return {
    name: 'Device time zone only',
    latitude: null,
    longitude: null,
    timeZone,
  };
}

export function detectDeviceLocation(): Promise<AppLocation> {
  if (!navigator.geolocation) {
    return Promise.reject(new Error('Geolocation is not supported by this browser.'));
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        resolve({
          name: 'Current device location',
          latitude: coords.latitude,
          longitude: coords.longitude,
          timeZone: tzLookup(coords.latitude, coords.longitude),
        });
      },
      (error) => {
        const reason = error.code === error.PERMISSION_DENIED
          ? 'Location permission was denied.'
          : error.code === error.POSITION_UNAVAILABLE
            ? 'The device could not determine its location.'
            : 'Device location request timed out.';
        reject(new Error(reason));
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 15 * 60 * 1000 }
    );
  });
}
