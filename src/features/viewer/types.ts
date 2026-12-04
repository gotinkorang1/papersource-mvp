export const STOREFRONT_EDIT_AREAS = ["products", "categories", "brands", "faqs", "pages"] as const;

export type StorefrontEditArea = (typeof STOREFRONT_EDIT_AREAS)[number];

/** Readable by page scripts so the browser knows a basket exists (the session cookie itself is httpOnly). */
export const BASKET_MARKER_COOKIE = "ps_basket";

/**
 * True when this browser may have per-visitor state worth fetching: a basket
 * marker or a Supabase auth cookie. Anonymous first-time visitors (and crawlers)
 * skip the request entirely.
 */
export function hasViewerCookies(cookieString: string): boolean {
  return cookieString.split(";").some((part) => {
    const name = part.trim().split("=")[0] ?? "";
    return name === BASKET_MARKER_COOKIE || (name.startsWith("sb-") && name.includes("-auth-token"));
  });
}
