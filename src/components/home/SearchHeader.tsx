import { SearchBar } from "./SearchBar";

interface SearchHeaderProps {
  query: string;
  count: number;
  /** True when the search itself failed, so `count` is not a result count. */
  unavailable?: boolean;
}

export function SearchHeader({
  query,
  count,
  unavailable = false,
}: SearchHeaderProps) {
  return (
    <header className="rise">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
        {query ? "Search results" : "Search products"}
      </h1>

      {query ? (
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          {unavailable ? (
            <>Search is temporarily unavailable for{" "}</>
          ) : (
            <>
              {count} result{count === 1 ? "" : "s"} for{" "}
            </>
          )}
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            &ldquo;{query}&rdquo;
          </span>
        </p>
      ) : (
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Find any product by name and check its Nutri-Score and NOVA level.
        </p>
      )}

      {/* The Navbar search is hidden below `md`, so phones keep one here */}
      <div className="mt-4 max-w-xl md:hidden">
        <SearchBar key={query} initialValue={query} variant="compact" />
      </div>
    </header>
  );
}
