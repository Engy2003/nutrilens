import { NextRequest, NextResponse } from "next/server";
import { UpstreamError, searchProductsByName } from "@/lib/api";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") || "";

  if (!query.trim()) {
    return NextResponse.json({ products: [] });
  }

  try {
    const products = await searchProductsByName(query);
    return NextResponse.json({ products });
  } catch (error) {
    // An upstream failure is not an empty result: say so, with a 503, so the
    // client can show an error state instead of "no results".
    const upstreamStatus = error instanceof UpstreamError ? error.status : 0;
    return NextResponse.json(
      {
        error: "upstream_unavailable",
        message:
          "Open Food Facts did not answer, so this search was not checked. This is an error, not an empty result.",
        upstream_status: upstreamStatus,
      },
      { status: 503 }
    );
  }
}
