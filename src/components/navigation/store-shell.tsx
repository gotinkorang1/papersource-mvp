import type { ReactNode } from "react";
import { CartDrawer } from "@/components/commerce/cart-drawer";
import { QuoteBasket } from "@/components/quotes/quote-basket";
import { MobileNav } from "@/components/navigation/mobile-nav";
import { StoreFooter } from "@/components/navigation/store-footer";
import { StoreHeader } from "@/components/navigation/store-header";
import { DualPathPreviewProvider } from "@/features/preview/dual-path-preview";
import { isDatabaseConfigured } from "@/lib/db/client";
import { AnnouncementBanner } from "@/components/navigation/announcement-banner";
import { GoogleCustomerReviewsBadge } from "@/components/marketing/google-customer-reviews-badge";

/**
 * Shared storefront chrome. It reads nothing about the visitor, so storefront
 * pages can be served from the static cache; the basket, sign-in name and staff
 * edit links load in the browser (see `loadViewerState`).
 */
export function StoreShell({ children }: { children: ReactNode }) {
  const persist = isDatabaseConfigured();

  return (
    <DualPathPreviewProvider persist={persist} loadViewer={persist}>
      <a
        href="#main-content"
        className="sr-only fixed left-3 top-3 z-[100] rounded-md bg-ink px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg focus:not-sr-only focus:outline-2 focus:outline-offset-2 focus:outline-ink"
      >
        Skip to content
      </a>
      <AnnouncementBanner />
      <StoreHeader />
      <div id="main-content" className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</div>
      <StoreFooter />
      <GoogleCustomerReviewsBadge />
      <MobileNav />
      <CartDrawer />
      <QuoteBasket />
    </DualPathPreviewProvider>
  );
}
