export const GUEST_SESSION_COOKIE = "ps_sid";

const SESSION_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isGuestSessionId(value: string | undefined): value is string {
  return Boolean(value && SESSION_ID.test(value));
}

export function guestSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
  };
}

/** Same lifetime as the guest session, but readable by page scripts (it holds no secret). */
export function basketMarkerCookieOptions() {
  return { ...guestSessionCookieOptions(), httpOnly: false };
}
