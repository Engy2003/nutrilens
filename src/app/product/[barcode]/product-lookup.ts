import { cache } from "react";
import { getProductByBarcode } from "@/lib/api";
import { MOCK_PRODUCTS } from "@/data/mock-products";
import type { EnrichedProduct } from "@/lib/product-logic";

export interface ProductLookup {
  product: EnrichedProduct;
  /** True when the product came from the bundled demo fixtures, not Open Food Facts. */
  isDemo: boolean;
}

/**
 * One lookup per request, shared by the segment layout, the page and
 * generateMetadata. Lives in its own module so all three call the same cached
 * function.
 *
 * Throws UpstreamError when Open Food Facts fails, so an outage can never be
 * rendered as "Product Not Found". Only a genuine "no such product" answer
 * comes back as null.
 */
export const fetchProductSafely = cache(
  async (barcode: string): Promise<ProductLookup | null> => {
    const cleanCode = barcode.trim();

    const product = await getProductByBarcode(cleanCode);
    if (product && product.product_name?.trim()) {
      return { product: product as EnrichedProduct, isDemo: false };
    }

    // Demo fixtures are for offline UI work and never ship in production.
    if (process.env.NODE_ENV !== "production") {
      const demo = MOCK_PRODUCTS[cleanCode] as EnrichedProduct | undefined;
      if (demo) return { product: demo, isDemo: true };
    }

    return null;
  }
);
