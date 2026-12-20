import { afterEach, describe, expect, it, vi } from "vitest";
import {
  UpstreamError,
  getHealthierAlternatives,
  getProductByBarcode,
  searchProductsByName,
} from "@/lib/api";

type FetchMock = ReturnType<typeof vi.fn>;

function mockFetchOnce(payload: unknown, init?: { ok?: boolean; status?: number }) {
  const response = {
    ok: init?.ok ?? true,
    status: init?.status ?? 200,
    json: async () => payload,
  };
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock as unknown as FetchMock;
}

function lastCall(fetchMock: FetchMock) {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit & { next?: { revalidate?: number } }];
  return { url, init };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getProductByBarcode", () => {
  it("does not call Open Food Facts for a code shorter than 4 digits", async () => {
    const fetchMock = mockFetchOnce({ status: 1, product: {} });
    await expect(getProductByBarcode("123")).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not call Open Food Facts for a code longer than 14 digits", async () => {
    const fetchMock = mockFetchOnce({ status: 1, product: {} });
    await expect(getProductByBarcode("123456789012345")).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requests the OFF v2 product endpoint with a field allowlist, a UA and a 24h revalidate", async () => {
    const fetchMock = mockFetchOnce({
      status: 1,
      product: { code: "3017620422003", product_name: "Nutella" },
    });

    const product = await getProductByBarcode(" 3017620422003 ");
    expect(product?.product_name).toBe("Nutella");

    const { url, init } = lastCall(fetchMock);
    expect(url).toMatch(
      /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/3017620422003\.json\?fields=/
    );
    expect(url).toContain("nutriscore_grade");
    expect(url).toContain("nova_group");
    expect(url).toContain("additives_tags");
    const headers = init.headers as Record<string, string>;
    expect(headers["User-Agent"]).toMatch(/^NutriLens\//);
    // The caching contract the product page relies on.
    expect(init.next).toEqual({ revalidate: 86400 });
  });

  it("fills defaults for a product with missing optional fields", async () => {
    mockFetchOnce({ status: 1, product: { code: "3017620422003" } });
    const product = await getProductByBarcode("3017620422003");
    expect(product?.product_name).toBe("Unnamed Product");
    expect(product?.nutriscore_grade).toBe("unknown");
    expect(product?.ecoscore_grade).toBe("unknown");
    expect(product?.nova_group).toBeNull();
  });

  it("returns null when Open Food Facts reports the product as unknown", async () => {
    mockFetchOnce({ status: 0 });
    await expect(getProductByBarcode("3017620422003")).resolves.toBeNull();
  });

  it("throws UpstreamError on a non-2xx response instead of reporting no product", async () => {
    mockFetchOnce({}, { ok: false, status: 500 });
    await expect(
      getProductByBarcode("3017620422003")
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it("carries the upstream status on the thrown error", async () => {
    mockFetchOnce({}, { ok: false, status: 503 });
    await expect(getProductByBarcode("3017620422003")).rejects.toMatchObject({
      name: "UpstreamError",
      status: 503,
    });
  });

  it("throws UpstreamError when the network fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ENOTFOUND")));
    await expect(
      getProductByBarcode("3017620422003")
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it("treats an upstream 404 as 'no such product', not as a failure", async () => {
    mockFetchOnce({}, { ok: false, status: 404 });
    await expect(getProductByBarcode("9876543210987")).resolves.toBeNull();
  });

  it("keeps 'product does not exist' and 'upstream failed' apart", async () => {
    mockFetchOnce({ status: 0 });
    await expect(getProductByBarcode("3017620422003")).resolves.toBeNull();

    mockFetchOnce({}, { ok: false, status: 503 });
    await expect(
      getProductByBarcode("3017620422003")
    ).rejects.toBeInstanceOf(UpstreamError);
  });
});

describe("getHealthierAlternatives", () => {
  it("queries the most specific category, A/B grades only, and drops the current product", async () => {
    const fetchMock = mockFetchOnce({
      products: [
        { code: "3017620422003", product_name: "Current product" },
        { code: "1111111111111", product_name: "Alternative one" },
        { code: "2222222222222", product_name: "Alternative two" },
        { code: "3333333333333", product_name: "Alternative three" },
        { code: "4444444444444", product_name: "Alternative four" },
        { code: "5555555555555" },
      ],
    });

    const alternatives = await getHealthierAlternatives(
      ["en:spreads", "en:sweet-spreads"],
      "3017620422003"
    );

    const { url, init } = lastCall(fetchMock);
    expect(url).toContain("categories_tags=en%3Asweet-spreads");
    expect(url).toContain("nutriscore_grade=a,b");
    expect(init.next).toEqual({ revalidate: 86400 });
    expect(alternatives.map((item) => item.code)).toEqual([
      "1111111111111",
      "2222222222222",
      "3333333333333",
    ]);
  });

  it("makes no request when the product has no category", async () => {
    const fetchMock = mockFetchOnce({ products: [] });
    await expect(getHealthierAlternatives(undefined, "3017620422003")).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("searchProductsByName", () => {
  it("calls the legacy search endpoint with a 1h revalidate", async () => {
    const fetchMock = mockFetchOnce({
      products: [
        { code: "3017620422003", product_name: "Nutella" },
        { code: "", product_name: "Broken row" },
        { code: "8001505005707" },
      ],
    });

    const products = await searchProductsByName("  nutella  ");

    const { url, init } = lastCall(fetchMock);
    expect(url).toContain("/cgi/search.pl?search_terms=nutella");
    expect(init.next).toEqual({ revalidate: 3600 });
    expect(products.map((item) => item.code)).toEqual(["3017620422003"]);
  });

  it("returns an empty list for an empty query without a request", async () => {
    const fetchMock = mockFetchOnce({ products: [] });
    await expect(searchProductsByName("   ")).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
