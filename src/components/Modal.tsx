"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

type Props = { title: string; icon?: React.ReactNode; onClose: () => void; children: React.ReactNode };

/**
 * Centered dialog on desktop, bottom sheet on mobile. Closes on Escape and on backdrop click.
 * Rendered into <body> so it covers the header even when opened from a panel with its own z-index.
 * Only opened after a click, so `document` always exists.
 */
export default function Modal({ title, icon, onClose, children }: Props) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Focus the first control so keyboard users land inside the dialog.
    ref.current?.querySelector<HTMLElement>("input, button:not([aria-label='Close']), a, textarea")?.focus();
    // Capture phase + stopPropagation: Escape closes only the dialog, not the map panel behind it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return createPortal(
    <div
      className="animate-fade-in fixed inset-0 z-[1200] flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-2xl"
      >
        <div className="mb-4 flex items-start gap-3">
          {icon && (
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">{icon}</span>
          )}
          <h2 id={titleId} className="flex-1 pt-2 text-lg leading-snug font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-surface hover:text-ink"
          >
            <X className="size-4.5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
