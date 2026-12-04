import type { ReactNode } from "react";
import { StoreShell } from "@/components/navigation/store-shell";

// Marketing pages here are cached like the rest of the storefront; the quote
// pages that read the visitor's session opt into dynamic rendering themselves.
export const revalidate = 3600;

export default function CorporateLayout({ children }: { children: ReactNode }) {
  return <StoreShell>{children}</StoreShell>;
}
