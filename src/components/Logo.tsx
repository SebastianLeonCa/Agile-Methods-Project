import { Leaf } from "lucide-react";

/** `compact`: on narrow phones (< 420px) show only the icon, so the header fits the nav, bell and avatar. */
export default function Logo({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="inline-flex size-8 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
        <Leaf className="size-4.5" aria-hidden />
      </span>
      <span
        className={`font-display text-base font-bold tracking-tight whitespace-nowrap text-ink sm:text-lg ${compact ? "max-[419px]:sr-only" : ""}`}
      >
        CleanUp Map
      </span>
    </span>
  );
}
