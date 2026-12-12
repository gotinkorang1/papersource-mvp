import { and, desc, eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { orderItems, orders, productReviews, productVariants, products } from "@/lib/db/schema";

export type ProductReview = {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  displayName: string;
  createdAt: Date;
  verifiedPurchase: boolean;
};

export async function listApprovedProductReviews(productId: string): Promise<ProductReview[]> {
  if (!isDatabaseConfigured()) return [];
  try {
    return await loadApprovedProductReviews(productId);
  } catch {
    // Reviews are additive to the product page. If a hosted environment is
    // still applying the verified-review migration, do not take the whole
    // product route down because this optional query cannot run yet.
    return [];
  }
}

const loadApprovedProductReviews = unstable_cache(async function loadApprovedProductReviews(productId: string) {
    return await getDb().select({ id: productReviews.id, rating: productReviews.rating, title: productReviews.title, body: productReviews.body, displayName: productReviews.displayName, createdAt: productReviews.createdAt, verifiedPurchase: productReviews.verifiedPurchase })
      .from(productReviews)
      .where(and(eq(productReviews.productId, productId), eq(productReviews.status, "approved"), eq(productReviews.verifiedPurchase, true)))
      .orderBy(desc(productReviews.createdAt));
}, ["approved-product-reviews"], { revalidate: 3600, tags: ["reviews"] });

export async function findDeliveredOrderForReview(profileId: string, productId: string) {
  const [eligible] = await getDb()
    .select({ orderId: orders.id })
    .from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .innerJoin(productVariants, eq(productVariants.id, orderItems.variantId))
    .where(and(eq(orders.profileId, profileId), eq(orders.status, "delivered"), eq(productVariants.productId, productId)))
    .limit(1);
  return eligible?.orderId ?? null;
}

export async function createProductReview(input: { productId: string; profileId: string; rating: number; title?: string; body: string; displayName: string }) {
  const [product] = await getDb().select({ id: products.id }).from(products).where(eq(products.id, input.productId)).limit(1);
  if (!product) throw new Error("Product not found.");
  const orderId = await findDeliveredOrderForReview(input.profileId, input.productId);
  if (!orderId) throw new Error("A delivered order for this product is required.");
  await getDb().insert(productReviews).values({ ...input, orderId, verifiedPurchase: true, title: input.title || null, status: "pending" });
}

export type FeaturedReview = ProductReview & { productName: string; productSlug: string };

/**
 * Recent approved, verified-purchase reviews with a rating of 4 or more, for
 * the homepage. Returns an empty list when the database or the reviews table
 * is unavailable so the homepage can fall back to service promises.
 */
export async function listFeaturedReviews(limit = 3): Promise<FeaturedReview[]> {
  if (!isDatabaseConfigured()) return [];
  try {
    return await loadFeaturedReviews(limit);
  } catch {
    return [];
  }
}

const loadFeaturedReviews = unstable_cache(async function loadFeaturedReviews(limit: number) {
  const rows = await getDb()
    .select({ id: productReviews.id, rating: productReviews.rating, title: productReviews.title, body: productReviews.body, displayName: productReviews.displayName, createdAt: productReviews.createdAt, verifiedPurchase: productReviews.verifiedPurchase, productName: products.name, productSlug: products.slug })
    .from(productReviews)
    .innerJoin(products, eq(products.id, productReviews.productId))
    .where(and(eq(productReviews.status, "approved"), eq(productReviews.verifiedPurchase, true)))
    .orderBy(desc(productReviews.createdAt))
    .limit(30);
  return rows.filter((row) => row.rating >= 4).slice(0, limit);
}, ["featured-product-reviews"], { revalidate: 3600, tags: ["reviews"] });
