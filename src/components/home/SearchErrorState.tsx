"use client";

import { useRouter } from "next/navigation";
import { RefreshCw, TriangleAlert } from "lucide-react";

interface SearchErrorStateProps {
  query: string;
}

/**
 * Shown when the search itself failed (upstream down, rate limited, offline).
 * Deliberately different from SearchEmptyState: an error is not "no results".
 */
export function SearchErrorState({ query }: SearchErrorStateProps) {
  const router = useRouter();

  return (
    <div
      role="alert"
      className="mt-8 flex flex-col items-center rounded-3xl border border-amber-200 bg-amber-50 px-6 py-14 text-center dark:border-amber-500/30 dark:bg-amber-500/10"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
        <TriangleAlert className="h-6 w-6" />
      </span>

      <h2 className="mt-4 text-base font-bold text-amber-900 dark:text-amber-200">
        Search is unavailable right now
      </h2>
      <p className="mt-1 max-w-sm text-sm text-amber-800 dark:text-amber-300">
        Open Food Facts did not answer, so &ldquo;{query}&rdquo; was not
        checked. This is an error, not an empty result.
      </p>

      <button
        type="button"
        onClick={() => router.refresh()}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
      >
        <RefreshCw className="h-4 w-4" />
        Try again
      </button>
    </div>
  );
}
