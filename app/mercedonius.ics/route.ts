import { NextRequest, NextResponse } from "next/server";
import { createMercedoniusIcal } from "../../lib/mercedonius/ical";

/**
 * GET /mercedonius.ics
 *
 * iCalendar feed for the Mercedonius 13-month astronomical calendar.
 * Subscribable by Google Calendar, Apple Calendar, Outlook, etc.
 *
 * Returns Content-Type: text/calendar (required for calendar validation).
 *
 * URLs:
 *   https://mercedonius.sae963.com/mercedonius.ics   (https, Google/New Outlook)
 *   webcal://mercedonius.sae963.com/mercedonius.ics   (Apple/Classic Outlook)
 */
export async function GET(req: NextRequest) {
  const ics = createMercedoniusIcal();
  const download = req.nextUrl.searchParams.get("download") === "1";

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      ...(download ? { "Content-Disposition": 'attachment; filename="mercedonius.ics"' } : {}),
    },
  });
}
