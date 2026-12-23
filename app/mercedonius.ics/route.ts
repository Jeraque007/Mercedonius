import { NextRequest, NextResponse } from "next/server";
import { evaluateAccess, type AccessRecord } from "@lib/access-rules";
import { createServiceDatabaseClient, ServiceUnavailableError } from "@lib/server/access";
import { createMercedoniusIcal } from "../../lib/mercedonius/ical";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /mercedonius.ics?key=<personal feed key>
 *
 * Personal iCalendar feed of Mercedonius dates (Google Calendar, Apple
 * Calendar, Outlook). A paid feature: phone calendars cannot sign in, so
 * each account gets a secret feed key (subscriptions.feed_token), and the
 * feed is served only while that account has a trial or subscription.
 * The signed-in app gets the full feed address from /api/access.
 */
export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") ?? "";
  if (!UUID.test(key)) {
    return refuse("This calendar feed needs a personal link. Sign in to Mercedonius to get yours.", 401);
  }

  try {
    const db = createServiceDatabaseClient();
    const { data, error } = await db
      .from("subscriptions")
      .select("trial_ends_at,plan,paid_through,subscription_status")
      .eq("feed_token", key)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return refuse("This calendar feed link is not valid.", 404);
    if (!evaluateAccess(data as AccessRecord, new Date()).hasAccess) {
      return refuse("Your Mercedonius trial or subscription has ended. Subscribe to keep this feed updating.", 403);
    }
  } catch (e) {
    if (e instanceof ServiceUnavailableError) return refuse("The calendar feed is not configured.", 503);
    console.error("[ics] access check failed", e);
    return refuse("The calendar feed is temporarily unavailable.", 500);
  }

  const ics = createMercedoniusIcal();
  const download = req.nextUrl.searchParams.get("download") === "1";

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      // Personal link: shared caches must not serve it to anyone else.
      "Cache-Control": "private, max-age=3600",
      ...(download ? { "Content-Disposition": 'attachment; filename="mercedonius.ics"' } : {}),
    },
  });
}

function refuse(message: string, status: number) {
  return new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
