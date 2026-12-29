"use client";

import { useState } from "react";
import { site } from "@/lib/content";
import type { Copy } from "@/lib/i18n";
import { Icon } from "./icon";

const SHOWN_FOR = 2400;

export function CopyEmail({ words, label }: { readonly words: Copy["form"]["copy"]; readonly label: string }) {
  const [copied, setCopied] = useState<keyof typeof words>("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.email);
      setCopied("done");
    } catch {
      setCopied("failed"); // the address is on screen, so it can still be selected
    }
    window.setTimeout(() => setCopied("idle"), SHOWN_FOR);
  };
  return (
    <>
      <button type="button" className="copy" data-copied={copied} onClick={copy} aria-label={label}>
        <Icon name={copied === "done" ? "check" : "copy"} />
        <span>{words[copied]}</span>
      </button>
      <span className="sr-only" role="status">{copied === "idle" ? "" : words[copied]}</span>
    </>
  );
}
