"use client";

import { Share2 } from "lucide-react";
import { useState } from "react";

export default function ShareButton({ url }: { url: string }) {
  const [message, setMessage] = useState("");

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: "I backed Doobie", url });
      } else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied");
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        setMessage("Use Share on X or copy the page address to share.");
      }
    }
  }

  return (
    <span>
      <button type="button" onClick={share} className="btn-ghost">
        <Share2 className="h-4 w-4" aria-hidden="true" />
        Share
      </button>
      <span role="status" className="ml-2 text-sm text-slate-600">{message}</span>
    </span>
  );
}
