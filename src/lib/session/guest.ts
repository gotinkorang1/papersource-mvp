import { cookies } from "next/headers";
import {
  basketMarkerCookieOptions,
  GUEST_SESSION_COOKIE,
  guestSessionCookieOptions,
  isGuestSessionId,
} from "@/lib/session/constants";
import { BASKET_MARKER_COOKIE } from "@/features/viewer/types";

export { GUEST_SESSION_COOKIE, isGuestSessionId };

export async function readGuestSessionId() {
  const jar = await cookies();
  const value = jar.get(GUEST_SESSION_COOKIE)?.value;
  return isGuestSessionId(value) ? value : null;
}

/**
 * Returns the guest basket session, creating it on first use. Called only by
 * actions that change a basket, so browsing never sets a cookie (which would
 * stop the CDN caching storefront pages). Also refreshes the script-readable
 * basket marker that tells the browser to load the basket after page load.
 */
export async function getOrCreateGuestSessionId() {
  const jar = await cookies();
  const existing = await readGuestSessionId();
  const sessionId = existing ?? crypto.randomUUID();
  if (!existing) jar.set(GUEST_SESSION_COOKIE, sessionId, guestSessionCookieOptions());
  jar.set(BASKET_MARKER_COOKIE, "1", basketMarkerCookieOptions());
  return sessionId;
}
