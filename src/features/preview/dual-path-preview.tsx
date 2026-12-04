"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  Suspense,
  type ReactNode,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { addToCartAction, addToQuoteAction, clearCartAction, clearQuoteAction } from "@/features/preview/actions";
import { loadViewerState } from "@/features/viewer/actions";
import { hasViewerCookies, type StorefrontEditArea } from "@/features/viewer/types";
import type {
  CartLinePreview,
  ProductCardModel,
  QuoteLinePreview,
} from "@/types/catalogue";
import { pesewasToGhs, trackEcommerceEvent, trackEvent } from "@/lib/analytics";

/** Who is browsing. `null` until known (pages are served from the static cache). */
export type ViewerInfo = {
  customer: { fullName: string } | null;
  staffEditAreas: StorefrontEditArea[];
  savedLists: { id: string; name: string }[];
};

const ANONYMOUS_VIEWER: ViewerInfo = { customer: null, staffEditAreas: [], savedLists: [] };

type DualPathPreview = {
  viewer: ViewerInfo | null;
  cartLines: CartLinePreview[];
  quoteLines: QuoteLinePreview[];
  cartOpen: boolean;
  quoteOpen: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  setCartOpen: (open: boolean) => void;
  setQuoteOpen: (open: boolean) => void;
  addToCart: (product: ProductCardModel, quantity: number) => void;
  addToQuote: (product: ProductCardModel, quantity: number) => void;
  clearCart: () => void;
  clearQuote: () => void;
};

const DualPathPreviewContext = createContext<DualPathPreview | null>(null);

function mergeCartLine(
  current: CartLinePreview[],
  product: ProductCardModel,
  quantity: number,
): CartLinePreview[] {
  const existing = current.find((line) => line.id === product.variantId);
  if (existing) {
    return current.map((line) =>
      line.id === product.variantId
        ? { ...line, quantity: line.quantity + quantity }
        : line,
    );
  }

  return [
    ...current,
    {
      id: product.variantId,
      name: product.name,
      specLine: product.specLine,
      quantity,
      unitPricePesewas: product.unitPricePesewas,
      unitLabel: product.unitLabel,
    },
  ];
}

function mergeQuoteLine(
  current: QuoteLinePreview[],
  product: ProductCardModel,
  quantity: number,
): QuoteLinePreview[] {
  const existing = current.find((line) => line.id === product.variantId);
  if (existing) {
    return current.map((line) =>
      line.id === product.variantId
        ? { ...line, quantity: line.quantity + quantity }
        : line,
    );
  }

  return [
    ...current,
    {
      id: product.variantId,
      name: product.name,
      sku: product.sku,
      specLine: product.specLine,
      quantity,
      unitPricePesewas: product.unitPricePesewas,
      unitLabel: product.unitLabel,
    },
  ];
}

/**
 * Reloads the visitor whenever the URL changes, including query-only changes
 * such as `/cart?notice=updated` after a quantity update: checkout, sign-in
 * and sign-out change the basket or visitor on the server, and the shared
 * layout does not re-render. Lives under Suspense because reading search
 * parameters must not stop pages being pre-rendered.
 */
function ViewerSync({ refresh }: { refresh: () => () => void }) {
  const pathname = usePathname();
  const search = useSearchParams()?.toString() ?? "";
  useEffect(() => refresh(), [pathname, search, refresh]);
  return null;
}

export function DualPathPreviewProvider({
  children,
  persist = false,
  initialCartLines = [],
  initialQuoteLines = [],
  initialSyncError = null,
  loadViewer = false,
}: {
  children: ReactNode;
  persist?: boolean;
  /** Load the basket, sign-in name and staff permissions after the page loads. */
  loadViewer?: boolean;
  initialCartLines?: CartLinePreview[];
  initialQuoteLines?: QuoteLinePreview[];
  initialSyncError?: string | null;
}) {
  const [cartLines, setCartLines] = useState<CartLinePreview[]>(initialCartLines);
  const [quoteLines, setQuoteLines] = useState<QuoteLinePreview[]>(initialQuoteLines);
  const [cartOpen, setCartOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(initialSyncError);
  const cartLinesRef = useRef(initialCartLines);
  const quoteLinesRef = useRef(initialQuoteLines);
  const syncRequestRef = useRef(0);
  const [viewer, setViewer] = useState<ViewerInfo | null>(loadViewer ? null : ANONYMOUS_VIEWER);
  const clearSyncError = useCallback(() => setSyncError(null), []);

  const replaceLines = useCallback((nextCartLines: CartLinePreview[], nextQuoteLines: QuoteLinePreview[]) => {
    cartLinesRef.current = nextCartLines;
    quoteLinesRef.current = nextQuoteLines;
    setCartLines(nextCartLines);
    setQuoteLines(nextQuoteLines);
  }, []);

  // Loads the visitor (basket, name, staff permissions). Returns a cancel
  // function so a stale response never overwrites a newer one.
  const refreshViewer = useCallback(() => {
    let cancelled = false;
    // Anonymous visitors (and crawlers) have nothing to load: skip the server
    // round trip so cached pages cost nothing to serve.
    if (!hasViewerCookies(document.cookie)) {
      void Promise.resolve().then(() => {
        if (!cancelled) setViewer(ANONYMOUS_VIEWER);
      });
      return () => {
        cancelled = true;
      };
    }
    const startedAt = syncRequestRef.current;
    void loadViewerState()
      .then((state) => {
        if (cancelled) return;
        setViewer({ customer: state.customer, staffEditAreas: state.staffEditAreas, savedLists: state.savedLists });
        // A basket change made while this was loading is newer: keep it.
        if (startedAt === syncRequestRef.current) {
          replaceLines(state.cartLines, state.quoteLines);
          if (state.syncError) setSyncError(state.syncError);
        }
      })
      .catch((error) => {
        console.error("Could not load the visitor's basket", error);
        if (!cancelled) setViewer(ANONYMOUS_VIEWER);
      });
    return () => {
      cancelled = true;
    };
  }, [replaceLines]);

  const setCartOpenExclusive = useCallback((open: boolean) => {
    setCartOpen(open);
    if (open) {
      setQuoteOpen(false);
    }
  }, []);

  const setQuoteOpenExclusive = useCallback((open: boolean) => {
    setQuoteOpen(open);
    if (open) {
      setCartOpen(false);
    }
  }, []);

  const addToCart = useCallback(
    (product: ProductCardModel, quantity: number) => {
      const previousCartLines = cartLinesRef.current;
      const previousQuoteLines = quoteLinesRef.current;
      const nextCartLines = mergeCartLine(cartLinesRef.current, product, quantity);
      replaceLines(nextCartLines, quoteLinesRef.current);
      setQuoteOpen(false);
      setCartOpen(true);
      setSyncError(null);
      trackEcommerceEvent("add_to_cart", {
        value: pesewasToGhs(product.unitPricePesewas * quantity),
        items: [{ item_id: product.sku, item_name: product.name, price: pesewasToGhs(product.unitPricePesewas), quantity }],
      });

      if (persist) {
        const requestId = ++syncRequestRef.current;
        void addToCartAction({ variantId: product.variantId, quantity })
          .then((state) => {
            if (requestId === syncRequestRef.current) replaceLines(state.cartLines, state.quoteLines);
          })
          .catch((error) => {
            console.error("Could not persist the retail cart", error);
            if (requestId === syncRequestRef.current) {
              replaceLines(previousCartLines, previousQuoteLines);
              setSyncError("Your cart could not be synced. Please try again.");
            }
          });
      }
    },
    [persist, replaceLines],
  );

  const addToQuote = useCallback(
    (product: ProductCardModel, quantity: number) => {
      const previousCartLines = cartLinesRef.current;
      const previousQuoteLines = quoteLinesRef.current;
      const nextQuoteLines = mergeQuoteLine(quoteLinesRef.current, product, quantity);
      replaceLines(cartLinesRef.current, nextQuoteLines);
      setCartOpen(false);
      setQuoteOpen(true);
      setSyncError(null);
      trackEvent("generate_lead", {
        currency: "GHS",
        value: pesewasToGhs(product.unitPricePesewas * quantity),
        items: [{ item_id: product.sku, item_name: product.name, quantity }],
      });

      if (persist) {
        const requestId = ++syncRequestRef.current;
        void addToQuoteAction({ variantId: product.variantId, quantity })
          .then((state) => {
            if (requestId === syncRequestRef.current) replaceLines(state.cartLines, state.quoteLines);
          })
          .catch((error) => {
            console.error("Could not persist the quote basket", error);
            if (requestId === syncRequestRef.current) {
              replaceLines(previousCartLines, previousQuoteLines);
              setSyncError("Your quote list could not be synced. Please try again.");
            }
          });
      }
    },
    [persist, replaceLines],
  );

  const clearCart = useCallback(() => {
    const previousCartLines = cartLinesRef.current;
    replaceLines([], quoteLinesRef.current);
    setSyncError(null);
    if (persist) {
      const requestId = ++syncRequestRef.current;
      void clearCartAction().then((state) => {
        if (requestId === syncRequestRef.current) replaceLines(state.cartLines, state.quoteLines);
      }).catch((error) => {
        console.error("Could not clear the retail cart", error);
        if (requestId === syncRequestRef.current) {
          replaceLines(previousCartLines, quoteLinesRef.current);
          setSyncError("Your cart could not be cleared. Please try again.");
        }
      });
    }
  }, [persist, replaceLines]);

  const clearQuote = useCallback(() => {
    const previousQuoteLines = quoteLinesRef.current;
    replaceLines(cartLinesRef.current, []);
    setSyncError(null);
    if (persist) {
      const requestId = ++syncRequestRef.current;
      void clearQuoteAction().then((state) => {
        if (requestId === syncRequestRef.current) replaceLines(state.cartLines, state.quoteLines);
      }).catch((error) => {
        console.error("Could not clear the quote basket", error);
        if (requestId === syncRequestRef.current) {
          replaceLines(cartLinesRef.current, previousQuoteLines);
          setSyncError("Your quote list could not be cleared. Please try again.");
        }
      });
    }
  }, [persist, replaceLines]);

  const value = useMemo(
    () => ({
      viewer,
      cartLines,
      quoteLines,
      cartOpen,
      quoteOpen,
      syncError,
      clearSyncError,
      setCartOpen: setCartOpenExclusive,
      setQuoteOpen: setQuoteOpenExclusive,
      addToCart,
      addToQuote,
      clearCart,
      clearQuote,
    }),
    [
      viewer,
      addToCart,
      addToQuote,
      clearCart,
      clearQuote,
      cartLines,
      cartOpen,
      quoteLines,
      quoteOpen,
      syncError,
      clearSyncError,
      setCartOpenExclusive,
      setQuoteOpenExclusive,
    ],
  );

  return (
    <DualPathPreviewContext.Provider value={value}>
      {loadViewer ? (
        <Suspense fallback={null}>
          <ViewerSync refresh={refreshViewer} />
        </Suspense>
      ) : null}
      <div className="flex min-h-full flex-1 flex-col" data-store-shell="">
        {children}
      </div>
    </DualPathPreviewContext.Provider>
  );
}

export function useOptionalDualPathPreview() {
  return useContext(DualPathPreviewContext);
}

export function useDualPathPreview() {
  const value = useOptionalDualPathPreview();

  if (!value) {
    throw new Error("useDualPathPreview must be used within DualPathPreviewProvider");
  }

  return value;
}

/**
 * The current visitor, or `null` while it is still loading (or outside the
 * storefront). Use for anything that differs per visitor on a cached page.
 */
export function useViewer(): ViewerInfo | null {
  return useOptionalDualPathPreview()?.viewer ?? null;
}

/** Whether the signed-in staff member may edit this storefront area. */
export function useCanEdit(area: StorefrontEditArea): boolean {
  return useViewer()?.staffEditAreas.includes(area) ?? false;
}
