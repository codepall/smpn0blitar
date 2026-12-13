import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-[#E2E5EE] bg-white shadow-[0_1px_2px_rgba(23,26,43,0.04),0_18px_40px_-32px_rgba(23,26,43,0.3)] ${className}`}>
      {children}
    </div>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-[#171A2B]/40 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative flex max-h-[92vh] w-full ${wide ? "max-w-3xl" : "max-w-md"} flex-col overflow-hidden rounded-2xl border border-[#E2E5EE] bg-white shadow-xl animate-popIn`}>
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#EEF0F6] px-5 py-4">
          <div className="min-w-0">
            <p className="text-base font-bold text-[#171A2B]">{title}</p>
            {subtitle && <p className="mt-0.5 text-xs text-[#6B7280]">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-[#878D9E] hover:bg-[#F1F3F8] hover:text-[#171A2B]" aria-label="Tutup">
            <X size={17} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

/** Kotak ikon kecil dengan latar lembut. */
export function IconBox({ children, tone = "indigo" }: { children: ReactNode; tone?: "indigo" | "green" | "amber" | "rose" | "sky" }) {
  const tones = {
    indigo: "bg-[#EFF0FD] text-[#5B60D6]",
    green: "bg-[#EAF7F0] text-[#0E9F6E]",
    amber: "bg-[#FFF6E8] text-[#B45309]",
    rose: "bg-[#FDECEF] text-[#BE123C]",
    sky: "bg-[#EAF4FD] text-[#0369A1]",
  };
  return <span className={`grid h-9 w-9 place-items-center rounded-lg ${tones[tone]}`}>{children}</span>;
}
