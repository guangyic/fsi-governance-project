"use client";

// URL query state that works under static export: useSearchParams is read on the client only,
// inside a Suspense boundary. The fallback renders the same view with an empty query, so the
// exported HTML still has real content.
import { Suspense, useCallback, useEffect, type ComponentType } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LENS_LABEL, LENS_PARAM, LENS_VALUE } from "@/lib/site";

export interface QueryState {
  /** Current value of a query parameter, or "" when it is absent. */
  get: (key: string) => string;
  /** Updates the query string in place. A null or empty value removes the parameter. */
  set: (updates: Record<string, string | null>) => void;
}

const EMPTY: QueryState = { get: () => "", set: () => {} };

function useQueryState(): QueryState {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const get = useCallback((key: string) => params.get(key) ?? "", [params]);
  const set = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );
  return { get, set };
}

/** Wraps a view so that it receives `query`, with the Suspense boundary that static export needs. */
export function withQuery<P extends { query: QueryState }>(View: ComponentType<P>) {
  type Outer = Omit<P, "query">;
  function Connected(props: Outer) {
    const query = useQueryState();
    // Marks the page as interactive, for the end-to-end tests.
    useEffect(() => {
      document.documentElement.dataset.queryReady = "true";
      return () => {
        delete document.documentElement.dataset.queryReady;
      };
    }, []);
    return <View {...({ ...props, query } as P)} />;
  }
  return function WithQuery(props: Outer) {
    return (
      <Suspense fallback={<View {...({ ...props, query: EMPTY } as P)} />}>
        <Connected {...props} />
      </Suspense>
    );
  };
}

export const lensIsOn = (query: QueryState) => query.get(LENS_PARAM) === LENS_VALUE;

/**
 * The "Singapore core 5" toggle: limits a tool to the frameworks flagged `fsi_lens` in the data. The
 * state lives in `lens=fsi` (LENS_PARAM, LENS_VALUE); the label changed, the parameter did not.
 * The helper text lists the frameworks. With `compact`, the helper text is kept for screen readers
 * (it still describes the button) and shown as the button's tooltip, so the toggle fits one toolbar row.
 */
export function LensToggle({ query, lensNames, compact = false }: { query: QueryState; lensNames: string[]; compact?: boolean }) {
  const on = lensIsOn(query);
  if (lensNames.length === 0) return null;
  const helper = `${on ? "Showing only" : "Turn on to show only"}: ${lensNames.join(", ")}`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <button
        type="button"
        aria-pressed={on}
        aria-describedby="fsi-lens-description"
        data-testid="fsi-lens-toggle"
        title={compact ? helper : undefined}
        onClick={() => query.set({ [LENS_PARAM]: on ? null : LENS_VALUE })}
        className={`inline-flex min-h-10 items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-semibold pointer-coarse:min-h-11 ${
          on ? "border-accent bg-accent text-accent-ink" : "border-line-strong bg-page text-ink hover:bg-surface"
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-flex h-4 w-4 items-center justify-center rounded-sm border text-[11px] leading-none ${
            on ? "border-accent-ink" : "border-line-strong"
          }`}
        >
          {on ? "\u2713" : ""}
        </span>
        {LENS_LABEL}
      </button>
      <p id="fsi-lens-description" className={compact ? "sr-only" : "text-sm text-muted"}>
        {helper}
      </p>
    </div>
  );
}
