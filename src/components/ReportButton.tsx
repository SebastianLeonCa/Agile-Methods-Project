"use client";

import { CircleCheck, Flag } from "lucide-react";
import { useCallback, useState, useTransition } from "react";
import { reportContent } from "@/app/safety/actions";
import AuthPromptModal from "@/components/AuthPromptModal";
import Modal from "@/components/Modal";
import { Alert, buttonClass, chipClass, inputClass, secondaryButtonClass } from "@/components/ui";
import { REPORT_REASONS } from "@/lib/notifications";
import type { ReportTarget } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  target: ReportTarget;
  targetId: string;
  userId: string | null;
  /** Where to come back after logging in. */
  next: string;
  /** Icon-only button (for chat messages). */
  compact?: boolean;
};

/** "Report fake or offensive content": a small flag button that opens a reason form (writes content_reports). */
export default function ReportButton({ target, targetId, userId, next, compact }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();
  const close = useCallback(() => setOpen(false), []);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason) return setMessage("Choose a reason.");
    start(async () => {
      const result = await reportContent(target, targetId, reason, details);
      setMessage(result.message ?? "");
      if (result.done) setSent(true);
    });
  }

  const label = `Report this ${target}`;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={compact ? label : undefined}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full text-xs font-medium text-muted transition-colors duration-150 hover:text-ink",
          compact ? "p-1.5 opacity-60 hover:bg-white hover:opacity-100" : "px-2 py-1 hover:bg-surface",
        )}
      >
        <Flag className="size-3.5" aria-hidden />
        {!compact && label}
      </button>

      {open && !userId && <AuthPromptModal action="report content" next={next} onClose={close} />}
      {open && userId && (
        <Modal title={sent ? "Thanks for letting us know" : label} icon={<Flag className="size-5" aria-hidden />} onClose={close}>
          {sent ? (
            <div className="space-y-4">
              <p className="flex items-start gap-2 text-sm text-slate-700">
                <CircleCheck className="mt-0.5 size-4.5 shrink-0 text-brand" aria-hidden />
                Your report was sent. Our moderators will review it.
              </p>
              <button type="button" onClick={close} className={cn(buttonClass, "w-full")}>
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <p className="text-sm text-muted">Is something fake, wrong or offensive? Tell us what&rsquo;s going on.</p>
              {message && <Alert kind="error">{message}</Alert>}
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Reason</legend>
                <div className="flex flex-wrap gap-2">
                  {REPORT_REASONS.map((r) => (
                    <label key={r} className={chipClass}>
                      <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="sr-only" />
                      {r}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="space-y-1.5">
                <label htmlFor={`report-details-${targetId}`} className="block text-sm font-medium">
                  Details (optional)
                </label>
                <textarea
                  id={`report-details-${targetId}`}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  rows={3}
                  maxLength={400}
                  className={inputClass}
                />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={close} className={cn(secondaryButtonClass, "flex-1")}>
                  Cancel
                </button>
                <button type="submit" disabled={pending} className={cn(buttonClass, "flex-1")}>
                  {pending ? "Sending…" : "Send report"}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
