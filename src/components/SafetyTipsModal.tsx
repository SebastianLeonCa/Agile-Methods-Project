"use client";

import { ShieldCheck, TriangleAlert } from "lucide-react";
import Modal from "@/components/Modal";
import { buttonClass, secondaryButtonClass } from "@/components/ui";
import { DANGEROUS_WASTE_TIP, SAFETY_TIPS } from "@/lib/notifications";
import { cn } from "@/lib/utils";

type Props = { dangerous: boolean; pending: boolean; onConfirm: () => void; onClose: () => void };

/** Shown before joining a cleanup: the safety tips, and an extra warning when the spot has dangerous waste. */
export default function SafetyTipsModal({ dangerous, pending, onConfirm, onClose }: Props) {
  return (
    <Modal title="Before you go: stay safe" icon={<ShieldCheck className="size-5" aria-hidden />} onClose={onClose}>
      {dangerous && (
        <p role="alert" className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 size-4.5 shrink-0 text-medium" aria-hidden />
          {DANGEROUS_WASTE_TIP}
        </p>
      )}
      <ul aria-label="Safety tips" className="space-y-2.5 text-sm text-slate-700">
        {SAFETY_TIPS.map((tip) => (
          <li key={tip} className="flex gap-2.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            {tip}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex gap-2">
        <button type="button" onClick={onClose} className={cn(secondaryButtonClass, "flex-1")}>
          Not now
        </button>
        <button type="button" onClick={onConfirm} disabled={pending} className={cn(buttonClass, "flex-1")}>
          {pending ? "Joining…" : "Got it, I'm going"}
        </button>
      </div>
    </Modal>
  );
}
