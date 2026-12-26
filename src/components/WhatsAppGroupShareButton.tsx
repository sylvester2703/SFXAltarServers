"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { buildWhatsAppShareUrl, formatParishWhatsAppMessage } from "@/lib/notifications-client";

export function WhatsAppGroupShareButton({
  whatsappGroupUrl,
  parishName,
  title,
  messageBody,
  label = "Send to Altar Server WhatsApp Group",
}: {
  whatsappGroupUrl: string | null;
  parishName?: string;
  title: string;
  messageBody: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const formatted = formatParishWhatsAppMessage({
      parishName,
      title,
      body: messageBody,
    });

    if (whatsappGroupUrl && whatsappGroupUrl.startsWith("https://")) {
      try {
        await navigator.clipboard.writeText(formatted);
        setCopied(true);
        setTimeout(() => setCopied(false), 4000);
      } catch {
        // Clipboard permission fallback
      }
      window.open(whatsappGroupUrl, "_blank", "noopener,noreferrer");
    } else {
      window.open(buildWhatsAppShareUrl(formatted), "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleShare}
        className="inline-flex items-center gap-1.5 border border-burgundy text-burgundy bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-muted"
      >
        <Share2 className="w-3.5 h-3.5" />
        <span>{label}</span>
      </button>
      {copied && (
        <span className="text-[11px] text-gold-dark font-medium">
          Formatted message copied — paste directly into the Altar Server WhatsApp Group.
        </span>
      )}
    </div>
  );
}
