import type { ReactNode } from "react";
import { StoreShell } from "@/components/navigation/store-shell";

// Storefront pages read nothing about the visitor (that loads in the browser),
// so they are cached and refreshed at most hourly (admin edits refresh them at once). Pages that use
// search parameters (filters, search) still render on each request.
export const revalidate = 3600;

export default function StoreLayout({ children }: { children: ReactNode }) {
  return <StoreShell>{children}</StoreShell>;
}
