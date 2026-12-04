"use server";

import { z } from "zod";
import { loadGuestDualPath, type DualPathState } from "@/features/preview/actions";
import { findDeliveredOrderForReview } from "@/features/reviews/repository";
import { listSavedLists } from "@/features/saved-lists/repository";
import { readCustomerActor } from "@/lib/customer/require";
import { isDatabaseConfigured } from "@/lib/db/client";
import { canAccessAdmin } from "@/lib/staff/rbac";
import { readStaffActor } from "@/lib/staff/require";
import { STOREFRONT_EDIT_AREAS, type StorefrontEditArea } from "./types";

export type ViewerState = DualPathState & {
  customer: { fullName: string } | null;
  /** Storefront areas the signed-in staff member may edit (for inline Edit links). */
  staffEditAreas: StorefrontEditArea[];
  savedLists: { id: string; name: string }[];
};

/**
 * Everything on a storefront page that depends on who is visiting. Pages are
 * served from the static cache, so the browser asks for this once after load,
 * and only when the visitor has a basket or a sign-in cookie.
 */
export async function loadViewerState(): Promise<ViewerState> {
  const [dualPath, customer, staff] = await Promise.all([
    loadGuestDualPath(),
    isDatabaseConfigured() ? readCustomerActor().catch(() => null) : Promise.resolve(null),
    isDatabaseConfigured() ? readStaffActor().catch(() => null) : Promise.resolve(null),
  ]);

  const savedLists = customer
    ? (await listSavedLists(customer).catch(() => [])).map((list) => ({ id: list.id, name: list.name }))
    : [];

  return {
    ...dualPath,
    customer: customer ? { fullName: customer.fullName } : null,
    staffEditAreas: staff
      ? STOREFRONT_EDIT_AREAS.filter((area) => canAccessAdmin(staff.role, area, "write"))
      : [],
    savedLists,
  };
}

const productIdSchema = z.string().uuid();

/** Whether the signed-in customer has a delivered order containing this product. */
export async function canReviewProductAction(productId: string): Promise<boolean> {
  const parsed = productIdSchema.safeParse(productId);
  if (!parsed.success || !isDatabaseConfigured()) return false;
  const customer = await readCustomerActor().catch(() => null);
  if (!customer) return false;
  const orderId = await findDeliveredOrderForReview(customer.profileId, parsed.data).catch(() => null);
  return Boolean(orderId);
}
