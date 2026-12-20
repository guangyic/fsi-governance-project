"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/**
 * A paragraph clamped to 3 lines (2 on phones), with a "Read more" button when the text is longer. The full text is
 * always in the DOM, so search engines, screen readers, and find-in-page reach all of it. `footer` shares
 * the button's line, to save a line of height.
 */
export function ClampedText({ text, className = "", footer }: { text: string; className?: string; footer?: ReactNode }) {
  const [open, setOpen] = useState(false);
  // Before measuring, assume a long text overflows, so the button does not pop in after load.
  const [overflows, setOverflows] = useState(text.length > 240);
  const ref = useRef<HTMLParagraphElement>(null);
  const id = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      if (open) return;
      setOverflows(el.scrollHeight > el.clientHeight + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open]);

  return (
    <div className={className}>
      <p id={id} ref={ref} className={`max-w-3xl ${open ? "" : "line-clamp-2 sm:line-clamp-3"}`} data-testid="framework-description">
        {text}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted sm:gap-x-1">
        {overflows || open ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen((v) => !v)}
            className="link inline-flex min-h-8 items-center text-sm font-medium pointer-coarse:min-h-11 sm:mr-3"
          >
            {open ? "Show less" : "Read more"}
          </button>
        ) : null}
        {footer}
      </div>
    </div>
  );
}
