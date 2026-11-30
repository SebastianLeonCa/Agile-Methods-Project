"use client";

import { ChevronsLeftRight } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

type Props = { before: string; after: string; title: string; className?: string };

/**
 * Drag to compare: the "after" photo underneath, the "before" photo on top, cut at the handle.
 * A full-size transparent range input does the dragging, so it also works with the keyboard and screen readers.
 */
export default function BeforeAfterSlider({ before, after, title, className }: Props) {
  const [position, setPosition] = useState(50); // % of the width showing "before"

  return (
    <figure className={cn("relative overflow-hidden rounded-xl bg-slate-100 select-none", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={after} alt={`After photo of ${title}`} className="aspect-[16/10] w-full object-cover" draggable={false} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={before}
        alt={`Before photo of ${title}`}
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        className="absolute inset-0 h-full w-full object-cover"
        draggable={false}
      />

      <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow" style={{ left: `${position}%` }}>
        <span className="absolute top-1/2 left-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-md">
          <ChevronsLeftRight className="size-4.5" aria-hidden />
        </span>
      </div>
      <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-ink/70 px-2 py-0.5 text-xs font-medium text-white">
        Before
      </span>
      <span className="pointer-events-none absolute right-2 bottom-2 rounded-full bg-brand px-2 py-0.5 text-xs font-medium text-white">
        After
      </span>

      <input
        type="range"
        min={0}
        max={100}
        value={position}
        onChange={(e) => setPosition(Number(e.target.value))}
        aria-label="Compare before and after"
        className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
      />
    </figure>
  );
}
