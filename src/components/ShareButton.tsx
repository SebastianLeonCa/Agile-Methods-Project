"use client";

import { Check, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { secondaryButtonClass } from "@/components/ui";
import { cn } from "@/lib/utils";

type Props = { title: string; text: string; /** Path on this site, e.g. /map?spot=… */ path: string; className?: string };

/** Share with the phone's share sheet (Web Share API), or copy the link where that isn't available. */
export default function ShareButton({ title, text, path, className }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(t);
  }, [copied]);

  async function onShare() {
    const url = new URL(path, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return; // the user closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this link:", url);
    }
  }

  return (
    <button type="button" onClick={onShare} className={cn(secondaryButtonClass, className)}>
      {copied ? <Check className="size-4 text-brand" aria-hidden /> : <Share2 className="size-4" aria-hidden />}
      {copied ? "Link copied" : "Share"}
    </button>
  );
}
