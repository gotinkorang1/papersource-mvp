import { NextResponse } from "next/server";
import { listSearchIndex } from "@/features/catalogue";

// Built once and served from the cache, refreshed hourly (catalogue edits in
// the admin refresh it at once through the "catalogue" cache tag). The header
// search loads this on first focus and matches in the browser, so typing in
// the search box costs no server requests.
export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  try {
    return NextResponse.json({ products: await listSearchIndex() });
  } catch {
    // Without a database the build has nothing to index; the search box falls
    // back to the server suggestions endpoint.
    return NextResponse.json({ products: [] });
  }
}
