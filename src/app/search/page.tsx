import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { searchProductsByName } from "@/lib/api";
import { SearchHeader } from "@/components/home/SearchHeader";
import { SearchResults } from "@/components/home/SearchResults";
import { SearchEmptyState } from "@/components/home/SearchEmptyState";
import { SearchErrorState } from "@/components/home/SearchErrorState";
import { SearchMarketFilter } from "@/components/home/SearchMarketFilter";
import { buildMarketFromIso, MARKET_OPTIONS } from "@/lib/product-logic";
import { BARCODE_PATTERN } from "@/components/home/constants";

interface SearchPageProps {
  searchParams: Promise<{ q?: string; country?: string }>;
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const { q = "" } = await searchParams;
  return { title: q.trim() ? `Search: ${q.trim()}` : "Search" };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q = "", country = "GLOBAL" } = await searchParams;
  const query = q.trim();

  // A barcode typed in the URL goes straight to the product page
  if (BARCODE_PATTERN.test(query)) redirect(`/product/${query}`);

  const headerList = await headers();
  const autoIso =
    [headerList.get("x-vercel-ip-country"), headerList.get("cf-ipcountry")].find(
      (c) => c && c !== "XX" && c !== "T1"
    ) ||
    headerList.get("accept-language")?.match(/[a-z]{2,3}[-_]([A-Za-z]{2})\b/)?.[1] ||
    null;
  const autoMarket = autoIso ? buildMarketFromIso(autoIso, true) : null;

  const code = country.toUpperCase();
  const selected = MARKET_OPTIONS.some((m) => m.code === code) ? code : "GLOBAL";
  const market =
    selected === "AUTO"
      ? autoMarket
      : selected === "GLOBAL"
        ? null
        : buildMarketFromIso(selected);

  // A failed search must not be presented as "no results": keep the two apart.
  let products = null as Awaited<ReturnType<typeof searchProductsByName>> | null;
  let searchFailed = false;

  if (query) {
    try {
      products = await searchProductsByName(query, market?.tag);
    } catch {
      searchFailed = true;
    }
  }

  const count = products?.length ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <SearchHeader query={query} count={count} unavailable={searchFailed} />

      {query && (
        <SearchMarketFilter
          query={query}
          value={selected}
          autoLabel={autoMarket?.label}
        />
      )}

      {searchFailed ? (
        <SearchErrorState query={query} />
      ) : !query ? (
        <SearchEmptyState variant="idle" />
      ) : products && products.length === 0 ? (
        <SearchEmptyState variant="none" query={query} />
      ) : (
        <SearchResults key={`${query}-${selected}`} products={products ?? []} />
      )}
    </div>
  );
}
