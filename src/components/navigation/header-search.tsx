"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { searchCatalogueIndex, type SearchIndexEntry } from "@/features/catalogue/search";

type Suggestion = { slug: string; name: string; sku: string; specLine: string };

// One shared, cached copy of the catalogue index per page load (the desktop
// and mobile search boxes share it). A failed load is retried next time.
let searchIndexPromise: Promise<SearchIndexEntry[]> | null = null;
function loadSearchIndex(): Promise<SearchIndexEntry[]> {
  searchIndexPromise ??= fetch("/api/search/catalogue")
    .then((response) => {
      if (!response.ok) throw new Error("Search index unavailable");
      return response.json() as Promise<{ products?: SearchIndexEntry[] }>;
    })
    .then((data) => data.products ?? [])
    .catch((error) => {
      searchIndexPromise = null;
      throw error;
    });
  return searchIndexPromise;
}

async function serverSuggestions(value: string, signal: AbortSignal): Promise<Suggestion[]> {
  const response = await fetch(`/api/search/suggestions?q=${encodeURIComponent(value)}`, { signal });
  if (!response.ok) throw new Error("Suggestion request failed");
  const data = await response.json() as { suggestions?: Suggestion[] };
  return data.suggestions ?? [];
}

/** Matches in the browser from the cached index; falls back to the server. */
async function findSuggestions(value: string, signal: AbortSignal): Promise<Suggestion[]> {
  const index = await loadSearchIndex().catch(() => [] as SearchIndexEntry[]);
  if (!index.length) return serverSuggestions(value, signal);
  return searchCatalogueIndex(index, value).map(({ slug, name, sku, specLine }) => ({ slug, name, sku, specLine }));
}

export function HeaderSearch({
  className,
  defaultQuery = "",
  inputId = "universal-search",
}: {
  className?: string;
  defaultQuery?: string;
  inputId?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(defaultQuery);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [requestError, setRequestError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [isNavigating, startTransition] = useTransition();
  const requestRef = useRef<AbortController | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    // Route-provided search queries must replace stale state in the persistent header.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuery(defaultQuery);
    setSuggestions([]);
    setActive(-1);
    setOpen(false);
  }, [defaultQuery]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!formRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActive(-1);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    const value = query.trim();
    if (value.length < 2) {
      requestRef.current?.abort();
      return;
    }
    const timer = window.setTimeout(async () => {
      requestRef.current?.abort();
      const controller = new AbortController();
      requestRef.current = controller;
      setLoading(true);
      setRequestError(false);
      try {
        const next = await findSuggestions(value, controller.signal);
        if (controller.signal.aborted) return;
        setSuggestions(next); setActive(-1); setOpen(true);
      } catch {
        if (!controller.signal.aborted && requestRef.current === controller) {
          setSuggestions([]);
          setActive(-1);
          setRequestError(true);
          setOpen(true);
        }
      }
      finally {
        if (requestRef.current === controller) setLoading(false);
      }
    }, 180);
    return () => {
      window.clearTimeout(timer);
      requestRef.current?.abort();
    };
  }, [query, retryNonce]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next = query.trim();
    const destination = active >= 0 && suggestions[active]
      ? `/product/${suggestions[active].slug}`
      : next ? `/search?q=${encodeURIComponent(next)}` : "/search";
    startTransition(() => router.push(destination));
    setOpen(false);
    setActive(-1);
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className={cn("relative hidden min-w-0 flex-1 lg:block", className)}
      role="search"
      aria-busy={isNavigating}
    >
      <label htmlFor={inputId} className="sr-only">
        Search products
      </label>
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(event) => { const next = event.target.value; const shortQuery = next.trim().length < 2; setQuery(next); setRequestError(false); if (shortQuery) { setLoading(false); setSuggestions([]); } setOpen(!shortQuery); }}
        onFocus={() => { void loadSearchIndex().catch(() => {}); if (suggestions.length) setOpen(true); }}
        onKeyDown={(event) => {
          if (!open || !suggestions.length) return;
          if (event.key === "ArrowDown") { event.preventDefault(); setActive((index) => (index + 1) % suggestions.length); }
          if (event.key === "ArrowUp") { event.preventDefault(); setActive((index) => (index - 1 + suggestions.length) % suggestions.length); }
          if (event.key === "Escape") { setOpen(false); setActive(-1); }
        }}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && query.trim().length >= 2}
        aria-busy={loading}
        aria-controls={open && query.trim().length >= 2 ? `${inputId}-suggestions` : undefined}
        aria-activedescendant={active >= 0 ? `${inputId}-suggestion-${active}` : undefined}
        disabled={isNavigating}
        autoComplete="off"
        placeholder="Search paper, toner, pens, brands or SKU..."
        className="h-10 w-full rounded-md border border-border bg-cream px-3 text-sm text-ink transition-[background-color,border-color,box-shadow] duration-200 placeholder:text-slate focus-visible:border-ink focus-visible:bg-card focus-visible:shadow-[0_0_0_3px_rgba(43,50,49,0.08)] focus-visible:outline-none"
      />
      {open && query.trim().length >= 2 ? (
        <div id={`${inputId}-suggestions`} role="listbox" aria-label="Search suggestions" className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-border bg-card p-1 shadow-xl">
          {loading ? <p role="status" className="px-3 py-3 text-sm text-slate">Searching…</p> : null}
          {!loading && requestError ? <div className="flex items-center justify-between gap-3 px-3 py-3 text-sm text-slate"><p role="status">Suggestions are temporarily unavailable.</p><button type="button" onClick={() => setRetryNonce((value) => value + 1)} className="inline-flex min-h-11 shrink-0 items-center font-semibold text-ink underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">Retry</button></div> : null}
          {!loading && !requestError && suggestions.length === 0 ? <p role="status" className="px-3 py-3 text-sm text-slate">No matching products yet.</p> : null}
          {suggestions.map((suggestion, index) => (
            <button id={`${inputId}-suggestion-${index}`} key={suggestion.slug} type="button" role="option" aria-selected={index === active} disabled={isNavigating} onMouseDown={(event) => event.preventDefault()} onClick={() => { startTransition(() => router.push(`/product/${suggestion.slug}`)); setOpen(false); setActive(-1); }} className={cn("flex min-h-11 w-full items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink disabled:cursor-wait disabled:opacity-60", index === active ? "bg-cream" : "hover:bg-cream")}>
              <span className="min-w-0"><span className="block truncate text-sm font-medium text-ink">{suggestion.name}</span><span className="block truncate text-xs text-slate">{suggestion.specLine}</span></span>
              <span className="shrink-0 text-[11px] text-slate">{suggestion.sku}</span>
            </button>
          ))}
          {!loading ? <button type="submit" className="mt-1 inline-flex min-h-11 w-full items-center border-t border-border/70 px-3 py-2 text-left text-xs font-semibold text-ink hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink">View all results for “{query.trim()}”</button> : null}
        </div>
      ) : null}
    </form>
  );
}
