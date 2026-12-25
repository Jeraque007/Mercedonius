import { NextRequest, NextResponse } from 'next/server';
import tzLookup from '@photostructure/tz-lookup';
import { createServiceDatabaseClient, requireAccess, ServiceUnavailableError } from '@lib/server/access';

interface NominatimPlace {
  lat: string;
  lon: string;
  display_name: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    suburb?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get('q')?.trim();
  if (!query || query.length < 2) {
    return NextResponse.json({ results: [] });
  }
  if (query.length > 120) {
    return NextResponse.json({ error: 'Place search must be 120 characters or fewer.' }, { status: 400 });
  }

  // Place search serves paid features (location settings, birth chart).
  try {
    const gate = await requireAccess(createServiceDatabaseClient(), req);
    if ('response' in gate) return gate.response;
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
      return NextResponse.json({ error: 'Place search is not configured.' }, { status: 503 });
    }
    console.error('[Location search] access check failed', error);
    return NextResponse.json({ error: 'Place search failed. Please try again.' }, { status: 500 });
  }

  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('limit', '6');
    url.searchParams.set('q', query);

    const response = await fetch(url, {
      headers: { 'User-Agent': 'MercedoniusCalendar/1.0 (+https://mercedonius.sae963.com)' },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 60 },
    });
    if (!response.ok) {
      console.error('[Location search] Geocoder returned', response.status);
      return NextResponse.json({ error: 'Place search is temporarily unavailable.' }, { status: 502 });
    }

    const places = (await response.json()) as NominatimPlace[];
    const results = places
      .map((place) => {
        const latitude = Number(place.lat);
        const longitude = Number(place.lon);
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

        const address = place.address ?? {};
        const locality = address.city ?? address.town ?? address.village ?? address.suburb;
        const name = [
          locality,
          address.county,
          address.state,
          address.country,
        ].filter((part, index, all): part is string => Boolean(part) && all.indexOf(part) === index).join(', ')
          || place.display_name;

        return {
          name,
          latitude,
          longitude,
          timeZone: tzLookup(latitude, longitude),
        };
      })
      .filter((place): place is NonNullable<typeof place> => place !== null);

    return NextResponse.json({ results });
  } catch (error) {
    console.error('[Location search] Geocoder request failed', error);
    return NextResponse.json({ error: 'Place search failed. Please try again.' }, { status: 502 });
  }
}
