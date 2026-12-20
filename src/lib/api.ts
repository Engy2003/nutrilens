import { Product } from "@/types/product";

const BASE_URL =
  process.env.NEXT_PUBLIC_OFF_BASE_URL || "https://world.openfoodfacts.org";
const USER_AGENT =
  process.env.NEXT_PUBLIC_OFF_USER_AGENT ||
  "NutriLens/1.0 (https://github.com/Engy2003/nutrilens)";

/**
 * Open Food Facts failed to answer (network error, timeout, 5xx, rate limit).
 *
 * This is deliberately distinct from "the product does not exist": callers must
 * not render an upstream outage as an empty result or as a missing product.
 * `status` is the upstream HTTP status, or 0 when the request never completed.
 */
export class UpstreamError extends Error {
  readonly status: number;

  constructor(status: number, message?: string) {
    super(message ?? `Open Food Facts request failed (status ${status})`);
    this.name = "UpstreamError";
    this.status = status;
  }
}

const PRODUCT_FIELDS = [
  "code",
  "product_name",
  "brands",
  "quantity",
  "image_front_url",
  "image_front_small_url",
  "nutriscore_grade",
  "nutriscore_score",
  "nova_group",
  "ecoscore_grade",
  "categories_tags",
  "categories_hierarchy",
  "ingredients_text",
  "allergens_tags",
  "additives_tags",
  "nutriments",
  "nutrient_levels",
].join(",");

async function requestOff(
  url: string,
  revalidate: number
): Promise<Record<string, unknown>> {
  let res: Response;

  try {
    res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      next: { revalidate },
    });
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : "network error";
    throw new UpstreamError(0, `Open Food Facts is unreachable: ${detail}`);
  }

  if (!res.ok) {
    throw new UpstreamError(res.status);
  }

  try {
    const data: unknown = await res.json();
    if (!data || typeof data !== "object") {
      throw new UpstreamError(res.status, "Open Food Facts returned no JSON body");
    }
    return data as Record<string, unknown>;
  } catch (cause) {
    if (cause instanceof UpstreamError) throw cause;
    throw new UpstreamError(
      res.status,
      "Open Food Facts returned a malformed JSON body"
    );
  }
}

export async function getProductByBarcode(
  barcode: string
): Promise<Product | null> {
  const cleanCode = barcode.trim();
  if (!/^\d{4,14}$/.test(cleanCode)) return null;

  let data: Record<string, unknown>;
  try {
    data = await requestOff(
      `${BASE_URL}/api/v2/product/${cleanCode}.json?fields=${PRODUCT_FIELDS}`,
      86400
    );
  } catch (error) {
    // Open Food Facts answers 404 (and, on the v1 shape, status: 0) for a
    // barcode it does not know. That is a real answer: not found, not a failure.
    if (error instanceof UpstreamError && error.status === 404) return null;
    throw error;
  }

  const product = data.product as Product | undefined;
  if (data.status === 0 || !product) return null;

  return {
    ...product,
    code: product.code || cleanCode,
    product_name: product.product_name || "Unnamed Product",
    nutriscore_grade: product.nutriscore_grade || "unknown",
    ecoscore_grade: product.ecoscore_grade || "unknown",
    nova_group: product.nova_group || null,
  };
}

export async function getHealthierAlternatives(
  categoriesTags: string[] | undefined,
  currentBarcode: string
): Promise<Product[]> {
  if (!categoriesTags || categoriesTags.length === 0) return [];

  const targetCategory = categoriesTags[categoriesTags.length - 1];

  const data = await requestOff(
    `${BASE_URL}/api/v2/search?categories_tags=${encodeURIComponent(
      targetCategory
    )}&nutriscore_grade=a,b&page_size=8&fields=code,product_name,brands,quantity,image_front_small_url,image_front_url,nutriscore_grade,nova_group,nutriments`,
    86400
  );

  const products = (data.products as Product[] | undefined) ?? [];
  return products
    .filter((item) => item.code !== currentBarcode && item.product_name)
    .slice(0, 3);
}

export async function searchProductsByName(
  query: string,
  countryTag?: string
): Promise<Product[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const countryFilter = countryTag
    ? `&tagtype_0=countries&tag_contains_0=contains&tag_0=${encodeURIComponent(
        countryTag.replace(/^en:/, "")
      )}`
    : "";

  const data = await requestOff(
    `${BASE_URL}/cgi/search.pl?search_terms=${encodeURIComponent(
      cleanQuery
    )}&search_simple=1&action=process&json=1${countryFilter}&page_size=12&fields=code,product_name,brands,quantity,image_front_small_url,nutriscore_grade,nova_group`,
    3600
  );

  const products = (data.products as Product[] | undefined) ?? [];
  return products.filter((item: Product) => item.code && item.product_name);
}
