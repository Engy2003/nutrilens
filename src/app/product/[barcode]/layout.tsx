import { notFound } from "next/navigation";
import { isValidBarcode } from "@/lib/product-logic";
import { fetchProductSafely } from "./product-lookup";

/**
 * The not-found decision has to happen above the route's loading.tsx boundary:
 * once that boundary flushes, the 200 status line is already on the wire and
 * notFound() can only change the body. A layout renders above the boundary, so
 * this is where the lookup and the 404 decision live.
 */
export default async function ProductLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ barcode: string }>;
}) {
  const { barcode } = await params;

  if (!isValidBarcode(barcode)) {
    notFound();
  }

  const lookup = await fetchProductSafely(barcode);
  if (!lookup) {
    notFound();
  }

  return <>{children}</>;
}
