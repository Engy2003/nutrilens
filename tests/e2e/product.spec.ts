import { expect, test } from "@playwright/test";

const BARCODE = "3017620422003";
// No entry for this code in src/data/mock-products.ts, so a render proves the
// live Open Food Facts fetch worked (the mock fallback cannot mask a failure).
const LIVE_ONLY_BARCODE = "8001505005707";
// Open Food Facts reports status 0 for this code.
const UNKNOWN_BARCODE = "9876543210987";

test.describe("product page (/product/[barcode])", () => {
  test("is server-rendered from Open Food Facts (HTML only, no JS)", async ({
    request,
  }) => {
    const response = await request.get(`/product/${BARCODE}`);
    expect(response.status()).toBe(200);

    const html = await response.text();
    expect(html).toMatch(/<title>[^<]*Nutella/i);
    expect(html).toContain("Nutella");
    expect(html).toContain(BARCODE);
    expect(html).toMatch(/Nutri-Score/i);
    expect(html).toMatch(/NOVA/i);
  });

  test("renders a product that exists only in Open Food Facts, not in the local mocks", async ({
    request,
  }) => {
    const response = await request.get(`/product/${LIVE_ONLY_BARCODE}`);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toMatch(/Nocciolata/i);
    expect(html).toContain(LIVE_ONLY_BARCODE);
  });

  test("renders the analysis even when the browser cannot reach the Open Food Facts API", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const blockedApiCalls: string[] = [];
    await context.route(
      /openfoodfacts\.org\/(api|cgi)\//,
      (route) => {
        blockedApiCalls.push(route.request().url());
        return route.abort();
      }
    );

    const page = await context.newPage();
    await page.goto(`/product/${BARCODE}`);

    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /Nutella/i
    );
    await expect(page.getByText(/Nutri-Score/i).first()).toBeVisible();
    // Product data came from the server: the browser made no OFF API call.
    // (Product photos still load straight from the OFF image CDN.)
    expect(blockedApiCalls).toEqual([]);

    await context.close();
  });

  test("caches the Open Food Facts response between requests", async ({
    request,
  }) => {
    // Warm the fetch cache.
    const warm = await request.get(`/product/${BARCODE}`);
    expect(warm.status()).toBe(200);

    const timings: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      const started = Date.now();
      const response = await request.get(`/product/${BARCODE}`);
      timings.push(Date.now() - started);
      expect(response.status()).toBe(200);
      expect(await response.text()).toContain("Nutella");
    }

    test.info().annotations.push({
      type: "timings-ms",
      description: timings.join(", "),
    });
    console.log(`[cache] 3 cached requests (ms): ${timings.join(", ")}`);
    expect(Math.min(...timings)).toBeLessThan(1000);
  });

  // Regression: this used to answer 200 with the not-found view (soft 404).
  test("answers 404 for a barcode Open Food Facts does not know", async ({
    request,
  }) => {
    const response = await request.get(`/product/${UNKNOWN_BARCODE}`);
    expect(response.status()).toBe(404);
    const html = await response.text();
    expect(html).toMatch(/could not be found|Not Found/i);
  });

  test("answers 404 for a malformed barcode", async ({ request }) => {
    const response = await request.get("/product/abc");
    expect(response.status()).toBe(404);
    const html = await response.text();
    expect(html).toMatch(/could not be found|Not Found/i);
  });

  test("a missing product still renders the product page for a real barcode", async ({
    request,
  }) => {
    const response = await request.get(`/product/${BARCODE}`);
    expect(response.status()).toBe(200);
    expect(await response.text()).not.toContain("Demo data");
  });

  test("deep link to a product works directly and keeps its canonical URL", async ({
    page,
  }) => {
    await page.goto(`/product/${BARCODE}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /Nutella/i
    );
    // The served HTML carries exactly one canonical tag; after hydration the
    // client re-applies it, so the DOM can hold two identical ones.
    await expect(page.locator('link[rel="canonical"]').first()).toHaveAttribute(
      "href",
      new RegExp(`/product/${BARCODE}$`)
    );
  });
});

test.describe("search API route (/api/search)", () => {
  test("returns an empty list when no query is given", async ({ request }) => {
    const response = await request.get("/api/search");
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ products: [] });
  });

  test("returns products for a name query", async ({ request }) => {
    // The upstream legacy search endpoint answers 503 intermittently and the
    // route turns any failure into an empty list, so allow a few attempts.
    let body: { products: Array<Record<string, unknown>> } = { products: [] };
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const response = await request.get("/api/search?q=nutella");
      expect(response.status()).toBe(200);
      body = await response.json();
      expect(Array.isArray(body.products)).toBe(true);
      if (body.products.length > 0) break;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
    expect(body.products.length).toBeGreaterThan(0);
    expect(body.products[0]).toHaveProperty("code");
    expect(body.products[0]).toHaveProperty("product_name");
  });
});
