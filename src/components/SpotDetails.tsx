"use client";

import { Calendar, CalendarClock, CalendarPlus, ChevronRight, CircleCheck, Flag, MapPin, Sparkles, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import ReportButton from "@/components/ReportButton";
import ShareButton from "@/components/ShareButton";
import { Badge, buttonClass, secondaryButtonClass } from "@/components/ui";
import { formatEventDate } from "@/lib/events";
import { DANGEROUS_WASTE_TIP } from "@/lib/notifications";
import type { Spot, SpotEvent, SpotStatus, Urgency } from "@/lib/types";
import { cn, formatDate, STATUS_LABEL, TYPE_LABEL, URGENCY_LABEL } from "@/lib/utils";

const URGENCY_BADGE: Record<Urgency, { dot: string; badge: string }> = {
  low: { dot: "bg-low", badge: "bg-green-50 text-green-800" },
  medium: { dot: "bg-medium", badge: "bg-amber-50 text-amber-800" },
  high: { dot: "bg-high", badge: "bg-red-50 text-red-700" },
};

const STATUS_BADGE: Record<SpotStatus, string> = {
  dirty: "bg-slate-100 text-slate-700",
  planned: "bg-brand-soft text-green-800",
  clean: "bg-blue-50 text-blue-700",
};

const CLOSE_DRAG = 80; // px dragged down on the handle to close the mobile sheet

export type Confirmations = {
  count: number;
  /** The current user already confirmed this spot. */
  mine: boolean;
  pending: boolean;
  onConfirm: () => void;
};

type Props = {
  spot: Spot;
  onClose: () => void;
  /** "Still dirty?" section; not shown for clean spots. */
  confirmations?: Confirmations;
  /** The spot's upcoming scheduled cleanups. */
  events?: SpotEvent[];
  /** "Organize a cleanup"; not shown for clean spots. */
  onOrganize?: () => void;
  /** "Flag dangerous waste" for spots not flagged yet; not shown for clean spots. */
  onFlagDangerous?: () => void;
  flagPending?: boolean;
  /** Shows "Report this spot" (null = visitor, who gets a login prompt). */
  userId?: string | null;
};

/** Floating card on desktop (slides in from the right), bottom sheet with a drag handle on mobile. */
export default function SpotDetails({ spot, onClose, confirmations, events = [], onOrganize, onFlagDangerous, flagPending, userId }: Props) {
  const [drag, setDrag] = useState<{ startY: number; dy: number } | null>(null);
  const photo = spot.before_photo_url ?? spot.after_photo_url;

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrag({ startY: e.clientY, dy: 0 });
    },
    onPointerMove: (e: React.PointerEvent) => drag && setDrag({ ...drag, dy: Math.max(0, e.clientY - drag.startY) }),
    onPointerUp: () => {
      if (drag && drag.dy > CLOSE_DRAG) onClose();
      setDrag(null);
    },
  };

  return (
    <aside
      aria-label="Spot details"
      style={drag ? { transform: `translateY(${drag.dy}px)`, transition: "none" } : undefined}
      className={cn(
        "absolute inset-x-0 bottom-0 z-[1000] flex max-h-[60%] flex-col overflow-clip rounded-t-3xl border border-line bg-white shadow-2xl",
        "animate-sheet-up sm:animate-slide-in sm:top-20 sm:right-4 sm:bottom-auto sm:left-auto sm:max-h-[calc(100%-6rem)] sm:w-[380px] sm:rounded-2xl",
      )}
    >
      {/* Drag handle (mobile only). */}
      <div {...handlers} className="flex shrink-0 cursor-grab touch-none justify-center py-2.5 sm:hidden" aria-hidden>
        <span className="h-1.5 w-10 rounded-full bg-slate-300" />
      </div>

      <div className="min-h-0 overflow-y-auto px-4 pb-6 sm:pt-4">
        <div className="relative">
          {spot.before_photo_url && spot.after_photo_url ? (
            <BeforeAfterSlider before={spot.before_photo_url} after={spot.after_photo_url} title={spot.title} />
          ) : (
            photo && <Photo src={photo} label={spot.after_photo_url ? "After" : undefined} title={spot.title} />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className={cn(
              "inline-flex size-9 items-center justify-center rounded-full bg-white/95 text-ink shadow-md transition-colors duration-150 hover:bg-surface",
              photo ? "absolute top-2 right-2" : "float-right",
            )}
          >
            <X className="size-4.5" aria-hidden />
          </button>
        </div>

        <h2 className="mt-4 text-lg leading-snug font-bold tracking-tight">{spot.title}</h2>

        <div className="mt-3 flex flex-wrap gap-2">
          <Badge className="bg-slate-100 text-slate-700">{TYPE_LABEL[spot.type]}</Badge>
          <Badge className={URGENCY_BADGE[spot.urgency].badge}>
            <span className={cn("size-2 rounded-full", URGENCY_BADGE[spot.urgency].dot)} aria-hidden />
            {URGENCY_LABEL[spot.urgency]}
          </Badge>
          <Badge className={STATUS_BADGE[spot.status]}>{STATUS_LABEL[spot.status]}</Badge>
        </div>

        {spot.dangerous_waste && spot.status !== "clean" && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <TriangleAlert className="mt-0.5 size-4.5 shrink-0 text-medium" aria-hidden />
            {DANGEROUS_WASTE_TIP}
          </p>
        )}

        {spot.description && <p className="mt-4 text-sm leading-relaxed text-slate-700">{spot.description}</p>}

        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm text-muted">
          {spot.address && (
            <div className="flex gap-2">
              <dt>
                <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-label="Address" />
              </dt>
              <dd>{spot.address}</dd>
            </div>
          )}
          <div className="flex gap-2">
            <dt>
              <Calendar className="mt-0.5 size-4 shrink-0 text-brand" aria-label="Reported" />
            </dt>
            <dd>Reported {formatDate(spot.created_at)}</dd>
          </div>
        </dl>

        {spot.status === "clean" && (
          <section aria-label="Cleaned up" className="mt-4 flex items-center gap-3 rounded-xl bg-blue-50 p-3.5">
            <Sparkles className="size-5 shrink-0 text-clean" aria-hidden />
            <p className="flex-1 text-sm font-medium text-blue-900">Cleaned up by the community!</p>
            <ShareButton
              title={`${spot.title} is clean!`}
              text={`This spot was cleaned up by volunteers on CleanUp Map. See the before & after:`}
              path={`/map?spot=${spot.id}`}
              className="shrink-0 px-3 py-2"
            />
          </section>
        )}
        {spot.status !== "clean" && (events.length > 0 || onOrganize) && <Cleanups events={events} onOrganize={onOrganize} />}
        {confirmations && spot.status !== "clean" && <StillDirty {...confirmations} />}

        {((onFlagDangerous && !spot.dangerous_waste && spot.status !== "clean") ||
          (userId !== undefined && userId !== spot.created_by)) && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            {onFlagDangerous && !spot.dangerous_waste && spot.status !== "clean" ? (
              <button
                type="button"
                onClick={onFlagDangerous}
                disabled={flagPending}
                className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium text-amber-800 transition-colors duration-150 hover:bg-amber-50 disabled:opacity-60"
              >
                <TriangleAlert className="size-3.5" aria-hidden /> {flagPending ? "Flagging…" : "Flag dangerous waste"}
              </button>
            ) : (
              <span />
            )}
            {userId !== undefined && userId !== spot.created_by && (
              <ReportButton target="spot" targetId={spot.id} userId={userId} next={`/map?spot=${spot.id}`} />
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

function Cleanups({ events, onOrganize }: { events: SpotEvent[]; onOrganize?: () => void }) {
  return (
    <section aria-label="Cleanups" className="mt-4 space-y-2">
      {events.map((e) => (
        <Link
          key={e.id}
          href={`/events/${e.id}`}
          className="flex items-center gap-3 rounded-xl border border-brand/30 bg-brand-soft p-3 text-sm transition-colors duration-150 hover:border-brand"
        >
          <CalendarClock className="size-5 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-ink">{e.title}</span>
            <span className="block text-green-900">{formatEventDate(e.starts_at)}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-brand" aria-label="View event" />
        </Link>
      ))}
      {onOrganize && (
        <button
          type="button"
          onClick={onOrganize}
          className={cn(events.length > 0 ? secondaryButtonClass : buttonClass, "w-full")}
        >
          <CalendarPlus className="size-4" aria-hidden />
          {events.length > 0 ? "Organize another cleanup" : "Organize a cleanup"}
        </button>
      )}
    </section>
  );
}

function StillDirty({ count, mine, pending, onConfirm }: Confirmations) {
  const people = count === 1 ? "1 person has" : `${count} people have`;
  return (
    <section aria-label="Still dirty?" className="mt-4 rounded-xl bg-surface p-3.5">
      <p className="text-sm font-medium text-ink">
        {count === 0 ? "Seen it recently? Let others know it still needs a cleanup." : `${people} confirmed it is still dirty.`}
      </p>
      <button
        type="button"
        onClick={onConfirm}
        disabled={mine || pending}
        className={cn(secondaryButtonClass, "mt-3 w-full", mine && "disabled:opacity-100")}
      >
        {mine ? <CircleCheck className="size-4 text-brand" aria-hidden /> : <Flag className="size-4" aria-hidden />}
        {mine ? "You confirmed it" : pending ? "Confirming…" : "Confirm still dirty"}
      </button>
    </section>
  );
}

function Photo({ src, label, title }: { src: string; label?: string; title: string }) {
  return (
    <figure className="relative overflow-hidden rounded-xl bg-slate-100">
      {/* Plain <img>: photos come from external hosts and we skip Vercel image optimization limits. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={label ? `${label} photo of ${title}` : `Photo of ${title}`}
        className="aspect-[16/10] w-full object-cover"
      />
      {label && (
        <figcaption className="absolute bottom-2 left-2 rounded-full bg-ink/70 px-2 py-0.5 text-xs font-medium text-white">
          {label}
        </figcaption>
      )}
    </figure>
  );
}
