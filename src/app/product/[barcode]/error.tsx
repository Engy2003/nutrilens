"use client";

import Link from "next/link";
import { RefreshCw, TriangleAlert } from "lucide-react";

/**
 * Reached when Open Food Facts fails for this barcode. Deliberately distinct
 * from not-found: the product may well exist, the lookup just failed.
 */
export default function ProductError({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-20 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
        <TriangleAlert className="h-6 w-6" />
      </span>
      <h2 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
        Could not load this product
      </h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Open Food Facts did not answer, so this is not a &ldquo;product not
        found&rdquo; result. The product may still exist.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-600"
        >
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>
        <Link
          href="/scan"
          className="rounded-full border border-slate-200 bg-white px-6 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#1E293B] dark:text-slate-200 dark:hover:bg-slate-700"
        >
          Scan another product
        </Link>
      </div>
    </div>
  );
}
