"use client";

import { ProductCard } from "@/components/products/product-card";
import { ProductGrid } from "@/components/products/product-grid";
import { CatalogueViewModeControl, type CatalogueViewMode } from "@/components/products/catalogue-view-mode";
import { ProductListItem } from "@/components/products/product-list-item";
import { useCanEdit, useDualPathPreview } from "@/features/preview/dual-path-preview";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import type { ProductCardModel } from "@/types/catalogue";
import { readLocalValue, writeLocalValue } from "@/lib/browser/local-storage";
import { pesewasToGhs, trackEcommerceEvent } from "@/lib/analytics";

const VIEW_MODE_STORAGE_KEY = "papersource.catalogue.view-mode";

export function ProductGridList({
  products,
  canEdit: canEditOverride,
  viewMode: controlledViewMode,
  onViewModeChange,
  showViewModeControl = true,
}: {
  products: ProductCardModel[];
  canEdit?: boolean;
  viewMode?: CatalogueViewMode;
  onViewModeChange?: (value: CatalogueViewMode) => void;
  showViewModeControl?: boolean;
}) {
  const { addToCart, addToQuote } = useDualPathPreview();
  const canEditProducts = useCanEdit("products");
  const canEdit = canEditOverride ?? canEditProducts;
  const [viewMode, setSelectedViewMode] = useState<CatalogueViewMode>(controlledViewMode ?? "default");
  const [isPending, beginTransition] = useTransition();
  const listTrackingKey = products.map((product) => product.id).join(",");
  const trackedListKey = useRef<string | null>(null);

  useEffect(() => {
    if (!products.length || trackedListKey.current === listTrackingKey) return;
    trackedListKey.current = listTrackingKey;
    trackEcommerceEvent("view_item_list", {
      items: products.map((product) => ({
        item_id: product.sku,
        item_name: product.name,
        price: pesewasToGhs(product.unitPricePesewas),
        quantity: 1,
      })),
    });
  }, [listTrackingKey, products]);

  useEffect(() => {
    if (controlledViewMode) {
      // URL-controlled presentation can change after navigation without a remount.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedViewMode(controlledViewMode);
      return;
    }
    const saved = readLocalValue(VIEW_MODE_STORAGE_KEY);
    if (saved === "default" || saved === "grid" || saved === "list" || saved === "content") {
      // Client preference is read after hydration to avoid accessing window on the server.
      setSelectedViewMode(saved);
      return;
    }
    // List mode is easier to scan and interact with on narrow screens. Only
    // apply it when there is no saved preference, so an explicit user choice
    // always wins on subsequent visits.
    if (window.matchMedia?.("(max-width: 639px)").matches) {
      // Mobile default is deliberately selected after hydration.
      setSelectedViewMode("list");
    }
  }, [controlledViewMode]);

  const setViewMode = (next: CatalogueViewMode) => {
    beginTransition(() => setSelectedViewMode(next));
    writeLocalValue(VIEW_MODE_STORAGE_KEY, next);
    onViewModeChange?.(next);
  };

  if (products.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6 text-center shadow-sm sm:p-8">
        <p className="font-heading text-xl text-ink">Nothing matched this selection</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate">
          Try a broader search, browse the full catalogue, or send us your requirements for a tailored quote.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/shop" className="inline-flex min-h-11 items-center rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">Clear filters and browse all</Link>
          <Link href="/request-quote" className="inline-flex min-h-11 items-center rounded-md border border-border px-4 py-2 text-sm font-medium text-ink transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">Request a quote</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-5 transition-opacity duration-150 motion-reduce:transition-none ${isPending ? "opacity-60" : "opacity-100"}`} aria-busy={isPending || undefined} data-view-pending={isPending || undefined}>
      {showViewModeControl ? <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate" aria-live="polite">{isPending ? "Updating view…" : `${products.length} ${products.length === 1 ? "product" : "products"}`}</p><CatalogueViewModeControl value={viewMode} onChange={setViewMode} compact /></div> : null}
      {viewMode === "list" || viewMode === "content" ? (
        <div data-catalogue-view={viewMode} className="grid gap-3">
          {products.map((product, index) => <ProductListItem key={product.id} product={product} variant={viewMode} onAddToCart={addToCart} onAddToQuote={addToQuote} canEdit={canEdit} priority={index === 0} />)}
        </div>
      ) : viewMode === "default" ? (
        <>
          {/* Both responsive shells share the same data. Keep their images lazy
              so the hidden breakpoint variant cannot create duplicate eager
              downloads for the first product. */}
          <div data-catalogue-view="list" className="grid gap-3 sm:hidden">
            {products.map((product) => <ProductListItem key={`mobile-${product.id}`} product={product} variant="list" onAddToCart={addToCart} onAddToQuote={addToQuote} canEdit={canEdit} />)}
          </div>
          <ProductGrid className="hidden sm:grid">
            {products.map((product, index) => (
              <div key={`desktop-${product.id}`} data-catalogue-view="default">
                <ProductCard
                  product={product}
                  className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2"
                  style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}
                  onAddToCart={addToCart}
                  onAddToQuote={addToQuote}
                  canEdit={canEdit}
                />
              </div>
            ))}
          </ProductGrid>
        </>
      ) : (
        <ProductGrid className={viewMode === "grid" ? "sm:grid-cols-3 xl:grid-cols-5" : undefined}>
          {products.map((product, index) => (
            <div key={product.id} data-catalogue-view={viewMode}>
              <ProductCard
                product={product}
                className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2"
                style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}
                onAddToCart={addToCart}
                onAddToQuote={addToQuote}
                canEdit={canEdit}
                priority={index === 0}
              />
            </div>
          ))}
        </ProductGrid>
      )}
    </div>
  );
}
