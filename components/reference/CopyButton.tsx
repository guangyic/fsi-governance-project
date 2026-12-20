"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A button that copies a code block's text. It needs no dependency: it uses the Clipboard API and
 * renders nothing where that API is missing (for example on a page served over plain HTTP).
 *
 * Accessibility: a real button named "Copy <label>"; the result ("Copied" or "Copy failed") is
 * announced through a polite live region.
 */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [supported, setSupported] = useState(false);
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setSupported(typeof navigator !== "undefined" && !!navigator.clipboard?.writeText);
    return () => window.clearTimeout(timer.current);
  }, []);

  if (!supported) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2000);
  };

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="inline-flex min-h-9 items-center rounded-md border border-line-strong bg-page px-2.5 text-sm font-medium text-ink hover:bg-raised pointer-coarse:min-h-11"
        data-testid="copy-button"
      >
        {state === "copied" ? "Copied" : "Copy"}
        <span className="sr-only"> {label}</span>
      </button>
      <span className="sr-only" aria-live="polite">
        {state === "copied" ? `${label} copied` : state === "failed" ? "Copy failed" : ""}
      </span>
    </>
  );
}
