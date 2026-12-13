import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
}

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

let openDialog: ((options: ConfirmOptions) => Promise<boolean>) | null = null;

/**
 * Tanya konfirmasi memakai dialog aplikasi sendiri, bukan dialog bawaan browser.
 * Pemakaian: if (!(await confirmDialog({ title: "Hapus data?" }))) return;
 */
export function confirmDialog(options: ConfirmOptions | string): Promise<boolean> {
  const opts = typeof options === "string" ? { title: options } : options;
  if (!openDialog) {
    // DialogHost belum terpasang: jangan mengubah data tanpa persetujuan.
    return Promise.resolve(false);
  }
  return openDialog(opts);
}

export function DialogHost() {
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    openDialog = (options) =>
      new Promise<boolean>((resolve) => {
        setPending({ ...options, resolve });
      });
    return () => {
      openDialog = null;
    };
  }, []);

  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const finish = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  if (!pending) return null;
  const danger = pending.tone === "danger";

  return (
    <div className="fixed inset-0 z-[90] grid place-items-center p-4">
      <div className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm animate-fadeIn" onClick={() => finish(false)} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={pending.title}
        className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-ink-900 p-5 shadow-luxe animate-popIn"
      >
        <button
          onClick={() => finish(false)}
          className="absolute right-2.5 top-2.5 rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"
          aria-label="Tutup"
        >
          <X size={16} />
        </button>
        <div className="flex items-start gap-3">
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${
              danger ? "bg-rose-500/12 text-rose-300" : "bg-gold-500/12 text-gold-300"
            }`}
          >
            <AlertTriangle size={18} />
          </span>
          <div className="min-w-0 pt-1">
            <p className="text-sm font-semibold text-slate-50">{pending.title}</p>
            {pending.message && <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{pending.message}</p>}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => finish(false)}
            className="rounded-xl border border-white/10 px-3.5 py-2 text-sm text-slate-300 hover:bg-white/[0.05]"
          >
            {pending.cancelLabel ?? "Batal"}
          </button>
          <button
            autoFocus
            onClick={() => finish(true)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold text-white ${
              danger ? "bg-rose-600 hover:bg-rose-500" : "bg-gradient-to-b from-gold-400 to-gold-600 hover:brightness-110"
            }`}
          >
            {pending.confirmLabel ?? "Lanjutkan"}
          </button>
        </div>
      </div>
    </div>
  );
}
