export function buildSpecLine(
  attributes: { key: string; valueText: string }[],
): string {
  const preferred = [
    "size",
    "gsm",
    "sheets",
    "colour",
    "ink_colour",
    "tip_size",
    "type",
    "oem",
    "yield",
    "compatible_models",
    "material",
    "capacity",
    "pack_quantity",
  ];
  const byKey = new Map(
    attributes.map((attribute) => [attribute.key, attribute.valueText]),
  );
  const parts = preferred
    .map((key) => byKey.get(key))
    .filter((value): value is string => Boolean(value));

  return parts.join(" • ");
}

/** Book-only secondary metadata; other catalogue items should not invent a title fallback. */
export function buildSupplementalSpecLine(
  attributes: { namespace: string; key: string; valueText: string }[],
): string {
  const byKey = new Map(
    attributes
      .filter((attribute) => attribute.namespace === "book")
      .map((attribute) => [attribute.key, attribute.valueText]),
  );
  const author = byKey.get("author");
  if (!author) return "";
  return [`By ${author}`, byKey.get("format")].filter(Boolean).join(" • ");
}

export function matchesCatalogueQuery(
  haystacks: string[],
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();

  if (!needle) {
    return true;
  }

  return haystacks.some((value) => value.toLowerCase().includes(needle));
}

export function uniqueCatalogueProducts<
  T extends { product: { id: string } },
>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    if (seen.has(row.product.id)) return false;
    seen.add(row.product.id);
    return true;
  });
}

/** One product in the browser-side search index (header autocomplete). */
export type SearchIndexEntry = {
  slug: string;
  name: string;
  sku: string;
  specLine: string;
  /** Lower-cased name, SKU, barcode, brand, categories, aliases and attributes. */
  terms: string;
};

export function searchIndexTerms(haystacks: string[]): string {
  return haystacks.filter(Boolean).join("\n").toLowerCase();
}

/**
 * Same matching rule as the server-side catalogue search (case-insensitive
 * substring across the product's searchable fields), run in the browser so
 * typing in the search box needs no server request.
 */
export function searchCatalogueIndex(index: SearchIndexEntry[], query: string, limit = 7): SearchIndexEntry[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];
  const results: SearchIndexEntry[] = [];
  for (const entry of index) {
    if (entry.terms.includes(needle)) {
      results.push(entry);
      if (results.length >= limit) break;
    }
  }
  return results;
}
