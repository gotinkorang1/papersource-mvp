import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const viewerActions = vi.hoisted(() => ({ loadViewerState: vi.fn(), canReviewProductAction: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ usePathname: () => "/product/a4-paper", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/features/preview/actions", () => ({
  addToCartAction: vi.fn(),
  addToQuoteAction: vi.fn(),
  clearCartAction: vi.fn(),
  clearQuoteAction: vi.fn(),
}));
vi.mock("@/features/viewer/actions", () => viewerActions);

import { AccountLink } from "@/components/navigation/account-link";
import { StaffEditLink } from "@/components/navigation/staff-edit-link";
import { DualPathPreviewProvider, useDualPathPreview } from "@/features/preview/dual-path-preview";
import { hasViewerCookies } from "./types";

function clearCookies() {
  for (const part of document.cookie.split(";")) {
    const name = part.trim().split("=")[0];
    if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  }
}

function CartCount() {
  const { cartLines } = useDualPathPreview();
  return <p>Cart: {cartLines.length}</p>;
}

function renderShell() {
  return render(
    <DualPathPreviewProvider persist loadViewer>
      <AccountLink />
      <StaffEditLink area="products" href="/admin/products/1">Edit product</StaffEditLink>
      <CartCount />
    </DualPathPreviewProvider>,
  );
}

describe("hasViewerCookies", () => {
  it("detects the basket marker and Supabase auth cookies only", () => {
    expect(hasViewerCookies("")).toBe(false);
    expect(hasViewerCookies("_ga=GA1.1; ps_consent=granted")).toBe(false);
    expect(hasViewerCookies("_ga=1; ps_basket=1")).toBe(true);
    expect(hasViewerCookies("sb-abc-auth-token.0=xyz")).toBe(true);
    expect(hasViewerCookies("sb-abc-auth-token=xyz; other=1")).toBe(true);
    expect(hasViewerCookies("ps_basketx=1")).toBe(false);
  });
});

describe("visitor state on cached storefront pages", () => {
  afterEach(() => {
    clearCookies();
    viewerActions.loadViewerState.mockReset();
  });

  it("makes no server request for an anonymous visitor", async () => {
    renderShell();
    await act(async () => {});
    expect(viewerActions.loadViewerState).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("link", { name: "Edit product" })).not.toBeInTheDocument();
  });

  it("loads the basket, customer name and staff permissions when cookies say there is something to load", async () => {
    document.cookie = "ps_basket=1; path=/";
    viewerActions.loadViewerState.mockResolvedValue({
      cartLines: [{ id: "v1", name: "A4 paper", specLine: "", quantity: 2, unitPricePesewas: 100, unitLabel: "ream" }],
      quoteLines: [],
      customer: { fullName: "Ama Mensah" },
      staffEditAreas: ["products"],
      savedLists: [],
    });
    renderShell();
    await waitFor(() => expect(screen.getByRole("link", { name: "Ama Mensah" })).toHaveAttribute("href", "/account"));
    expect(screen.getByRole("link", { name: "Edit product" })).toHaveAttribute("href", "/admin/products/1");
    expect(screen.getByText("Cart: 1")).toBeInTheDocument();
    expect(viewerActions.loadViewerState).toHaveBeenCalledTimes(1);
  });

  it("hides staff links from customers who cannot edit", async () => {
    document.cookie = "sb-test-auth-token=abc; path=/";
    viewerActions.loadViewerState.mockResolvedValue({ cartLines: [], quoteLines: [], customer: { fullName: "Kofi" }, staffEditAreas: [], savedLists: [] });
    renderShell();
    await waitFor(() => expect(screen.getByRole("link", { name: "Kofi" })).toBeInTheDocument());
    expect(screen.queryByRole("link", { name: "Edit product" })).not.toBeInTheDocument();
  });

  it("falls back to an anonymous view if loading fails", async () => {
    document.cookie = "ps_basket=1; path=/";
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    viewerActions.loadViewerState.mockRejectedValue(new Error("offline"));
    renderShell();
    await waitFor(() => expect(consoleError).toHaveBeenCalled());
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
    consoleError.mockRestore();
  });
});
