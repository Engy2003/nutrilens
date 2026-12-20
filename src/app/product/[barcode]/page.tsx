import { Suspense, cache } from "react";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import {
  AUTO_GEO_COOKIE_NAME,
  MARKET_COOKIE_NAME,
  buildMarketFromIso,
  determineTargetMarket,
  getCleanProductName,
  getHealthierAlternatives,
  getProductBreadcrumbs,
  getProductCategoryTitle,
  isActiveGrade,
  isValidBarcode,
  resolveNutriScoreGrade,
  shouldShowAlternativesSection,
  type EnrichedProduct,
} from "@/lib/product-logic";
import { ProductActions } from "@/components/product/ProductActions";
import { ProductHeroCard } from "@/components/product/ProductHeroCard";
import { NutritionalBreakdown } from "@/components/product/NutritionalBreakdown";
import { IngredientsAdditives } from "@/components/product/IngredientsAdditives";
import { HealthierAlternatives } from "@/components/product/HealthierAlternatives";
import ProductLoading from "./loading";
import { fetchProductSafely } from "./product-lookup";

interface ProductPageProps {
  params: Promise<{ barcode: string }>;
}

function extractIsoFromAcceptLanguage(headerVal: string | null): string | null {
  if (!headerVal) return null;
  const parts = headerVal.split(",");
  for (const part of parts) {
    const langTag = part.split(";")[0]?.trim();
    const match = langTag?.match(/^[a-z]{2,3}[-_]([A-Za-z]{2})\b/);
    if (match) {
      return match[1].toUpperCase();
    }
  }
  return null;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { barcode } = await params;
  if (!isValidBarcode(barcode)) {
    return { title: "Invalid Barcode" };
  }

  const lookup = await fetchProductSafely(barcode);
  if (!lookup) {
    return { title: "Product Not Found" };
  }

  const { product } = lookup;
  const cleanName = getCleanProductName(product);
  const resolvedGrade = resolveNutriScoreGrade(product);
  const gradeLabel = isActiveGrade(resolvedGrade)
    ? ` — Nutri-Score ${resolvedGrade.toUpperCase()}`
    : "";

  return {
    title: `${cleanName}${gradeLabel}`,
    description: `Inspect nutritional breakdown, NOVA processing level, additives, and healthier alternatives for ${cleanName}.`,
    alternates: { canonical: `/product/${barcode.trim()}` },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { barcode } = await params;
  if (!isValidBarcode(barcode)) {
    notFound();
  }

  const [lookup, headersList, cookieStore] = await Promise.all([
    fetchProductSafely(barcode),
    headers(),
    cookies(),
  ]);

  // The lookup settles here, above the Suspense boundary, so this notFound()
  // runs before the response body starts and can still set a real 404 status.
  if (!lookup) {
    notFound();
  }

  const { product, isDemo } = lookup;

  const manualCookieIso = cookieStore.get(MARKET_COOKIE_NAME)?.value;
  const autoCookieIso = cookieStore.get(AUTO_GEO_COOKIE_NAME)?.value;
  const headerGeoIso =
    headersList.get("x-vercel-ip-country") ||
    headersList.get("cf-ipcountry") ||
    headersList.get("x-country-code");

  const resolvedAutoIso =
    (headerGeoIso && headerGeoIso !== "XX" && headerGeoIso !== "T1"
      ? headerGeoIso
      : null) ||
    autoCookieIso ||
    extractIsoFromAcceptLanguage(headersList.get("accept-language"));

  const autoRegionMarket = resolvedAutoIso
    ? buildMarketFromIso(resolvedAutoIso, true)
    : null;

  const targetMarket = determineTargetMarket(
    product,
    manualCookieIso,
    resolvedAutoIso
  );

  const showAlternatives = shouldShowAlternativesSection(product);
  const alternatives = showAlternatives
    ? await getHealthierAlternatives(product, targetMarket)
    : [];

  const breadcrumbs = getProductBreadcrumbs(product);
  const categoryTitle = getProductCategoryTitle(product, "This Category");
  const displayCode = product.code || barcode.trim();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {isDemo && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <strong className="font-semibold">Demo data.</strong> Open Food Facts
          did not return this product, so a bundled sample is shown instead. Do
          not use this page as a nutritional reference.
        </p>
      )}
      <div className="rise mb-6 flex flex-wrap items-center justify-between gap-4">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
        >
          {breadcrumbs.map((crumb, idx) => (
            <span
              key={`${crumb}-${idx}`}
              className="inline-flex items-center gap-1.5"
            >
              {idx > 0 && (
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              )}
              <span
                className={
                  idx === breadcrumbs.length - 1
                    ? "font-semibold text-slate-900 dark:text-white"
                    : ""
                }
              >
                {crumb}
              </span>
            </span>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <span className="pop rounded-xl border border-slate-200/80 bg-slate-100/90 px-3.5 py-2 font-mono text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-[#1D2733] dark:text-slate-300">
            EAN {displayCode}
          </span>
          <ProductActions product={product} />
        </div>
      </div>

      <Suspense fallback={<ProductLoading />}>
        <ProductHeroCard product={product} />

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <NutritionalBreakdown product={product} />
          <IngredientsAdditives product={product} />
        </div>

        {showAlternatives && (
          <HealthierAlternatives
            currentProduct={product}
            alternatives={alternatives}
            categoryTitle={categoryTitle}
            marketCode={targetMarket?.code}
            marketLabel={targetMarket?.label}
            autoRegionCode={autoRegionMarket?.code}
            autoRegionLabel={autoRegionMarket?.label}
            isAutoMarket={!manualCookieIso}
          />
        )}
      </Suspense>
    </div>
  );
}