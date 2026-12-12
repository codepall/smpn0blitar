import React from "react";

/** Render teks biasa dengan gambar markdown ![alt](dataurl). */
export function RichText({ text, className }: { text: string; className?: string }) {
  const parts = String(text ?? "").split(/(!\[[^\]]*\]\([^)]+\))/g);
  return (
    <span className={className}>
      {parts.map((part, i) => {
        const m = part.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (m) {
          return (
            <img
              key={i}
              src={m[2]}
              alt={m[1] || "gambar"}
              className="my-2 max-h-48 rounded-lg border border-white/10 object-contain"
            />
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </span>
  );
}