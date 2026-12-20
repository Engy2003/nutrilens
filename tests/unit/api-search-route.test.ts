import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/search/route";

function searchRequest(query: string) {
  return new NextRequest(
    `http://localhost/api/search?q=${encodeURIComponent(query)}`
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/search", () => {
  it("returns 200 with an empty list when no query is given", async () => {
    const response = await GET(new NextRequest("http://localhost/api/search"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ products: [] });
  });

  it("returns 200 with products when the upstream answers", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          products: [{ code: "3017620422003", product_name: "Nutella" }],
        }),
      })
    );

    const response = await GET(searchRequest("nutella"));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.products).toHaveLength(1);
    expect(body.products[0].product_name).toBe("Nutella");
  });

  // Regression: an upstream outage used to come back as 200 { products: [] },
  // which the UI rendered as "no results".
  it("returns 503 with an error body when the upstream answers 5xx", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) })
    );

    const response = await GET(searchRequest("nutella"));
    expect(response.status).toBe(503);

    const body = await response.json();
    expect(body.error).toBe("upstream_unavailable");
    expect(body.upstream_status).toBe(503);
    expect(body.products).toBeUndefined();
  });

  it("returns 503 when the network is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));

    const response = await GET(searchRequest("nutella"));
    expect(response.status).toBe(503);
    expect((await response.json()).error).toBe("upstream_unavailable");
  });

  it("never reports an upstream failure as an empty result list", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) })
    );

    const body = await (await GET(searchRequest("nutella"))).json();
    expect(body.products).toBeUndefined();
    expect(body.error).toBe("upstream_unavailable");
  });
});
