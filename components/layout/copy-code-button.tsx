"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";

interface CopyCodeButtonProps {
  code: string;
}

export function CopyCodeButton({
  code,
}: CopyCodeButtonProps): React.JSX.Element {
  const [copied, setCopied] = React.useState(false);

  async function handleCopy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex h-7 items-center gap-1.5 rounded-full border border-white/85 bg-white/50 px-3 text-[11px] font-bold text-[#0F172A] shadow-sm backdrop-blur-md transition-colors hover:bg-white/80 hover:text-[#00685F]"
    >
      {copied ? (
        <>
          <Check className="size-3 text-[#047857]" />
          Copied
        </>
      ) : (
        <>
          <Copy className="size-3" />
          Copy
        </>
      )}
    </button>
  );
}
