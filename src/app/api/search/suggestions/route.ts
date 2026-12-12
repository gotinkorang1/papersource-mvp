import { NextResponse } from "next/server";
import { listProductCards } from "@/features/catalogue";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  // Keep autocomplete work bounded even when called outside the UI.
  if (query.length < 2 || query.length > 80) return NextResponse.json({ suggestions: [] });

  try {
    const products = await listProductCards({ query, maxResults: 7 });
    return NextResponse.json({
      suggestions: products.slice(0, 7).map(({ slug, name, sku, specLine }) => ({ slug, name, sku, specLine })),
    }, { headers: { "Cache-Control": "public, max-age=30, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch {
    return NextResponse.json({ suggestions: [] }, { status: 200 });
  }
}
