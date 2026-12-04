import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { searchCatalogueIndex, searchIndexTerms, type SearchIndexEntry } from "@/features/catalogue/search";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const index: SearchIndexEntry[] = [
  { slug: "double-a-a4", name: "Double A Premium A4 Paper", sku: "DA-A4-80", specLine: "A4 • 80gsm", terms: searchIndexTerms(["Double A Premium A4 Paper", "DA-A4-80", "Double A", "Paper", "copier paper"]) },
  { slug: "bic-pen", name: "BIC Cristal Pen", sku: "BIC-CR-B", specLine: "Blue", terms: searchIndexTerms(["BIC Cristal Pen", "BIC-CR-B", "BIC", "Writing", "biro"]) },
];

describe("searchCatalogueIndex", () => {
  it("matches name, SKU, brand and aliases case-insensitively, like the server search", () => {
    expect(searchCatalogueIndex(index, "a4").map((entry) => entry.slug)).toEqual(["double-a-a4"]);
    expect(searchCatalogueIndex(index, "bic-cr").map((entry) => entry.slug)).toEqual(["bic-pen"]);
    expect(searchCatalogueIndex(index, "BIRO").map((entry) => entry.slug)).toEqual(["bic-pen"]);
    expect(searchCatalogueIndex(index, "copier").map((entry) => entry.slug)).toEqual(["double-a-a4"]);
  });

  it("needs two characters and respects the limit", () => {
    expect(searchCatalogueIndex(index, "a")).toEqual([]);
    expect(searchCatalogueIndex(index, "er", 1)).toHaveLength(1);
  });
});

describe("HeaderSearch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("suggests from the cached catalogue index without calling the suggestions endpoint", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/search/catalogue") return new Response(JSON.stringify({ products: index }));
      throw new Error(`unexpected request ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    const { HeaderSearch } = await import("./header-search");
    render(<HeaderSearch />);

    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "cristal" } });
    expect(await screen.findByText("BIC Cristal Pen")).toBeInTheDocument();
    fireEvent.change(input, { target: { value: "double" } });
    expect(await screen.findByText("Double A Premium A4 Paper")).toBeInTheDocument();

    const urls = fetchMock.mock.calls.map(([url]) => url);
    expect(urls.every((url) => url === "/api/search/catalogue")).toBe(true);
    expect(urls).toHaveLength(1);
  });

  it("falls back to the server suggestions when the index is unavailable", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/search/catalogue") return new Response("unavailable", { status: 503 });
      return new Response(JSON.stringify({ suggestions: [{ slug: "stapler", name: "Desk Stapler", sku: "ST-1", specLine: "" }] }));
    });
    vi.stubGlobal("fetch", fetchMock);
    const { HeaderSearch } = await import("./header-search");
    render(<HeaderSearch />);

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "stapler" } });
    await waitFor(() => expect(screen.getByText("Desk Stapler")).toBeInTheDocument());
    expect(fetchMock.mock.calls.some(([url]) => String(url).startsWith("/api/search/suggestions?q=stapler"))).toBe(true);
  });
});
