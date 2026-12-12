import { useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { X, Search, Inbox, ChevronDown, Check } from "lucide-react";
import { initials } from "../lib/format";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function SectionTitle({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4 mb-5">
      <div>
        {eyebrow && (
          <p className="text-[11px] uppercase tracking-[0.22em] text-gold-500/80 mb-1.5">{eyebrow}</p>
        )}
        <h2 className="font-display text-2xl md:text-[26px] text-slate-50 leading-tight">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-7 animate-fadeUp">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-gold-500/85 mb-2">{eyebrow}</p>
        <h1 className="font-display text-3xl md:text-[38px] leading-none text-slate-50">{title}</h1>
        {description && <p className="text-sm text-slate-400 mt-3 max-w-xl">{description}</p>}
      </div>
      {action && <div className="flex items-center gap-2.5 shrink-0">{action}</div>}
    </div>
  );
}

type Variant = "gold" | "outline" | "ghost" | "danger";

export function Button({
  variant = "gold",
  children,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const styles: Record<Variant, string> = {
    gold: "bg-gradient-to-b from-gold-400 to-gold-600 text-white hover:brightness-110 shadow-[0_10px_26px_-12px_rgba(91,96,214,0.65)]",
    outline: "border border-gold-500/40 text-gold-300 hover:bg-gold-500/10",
    ghost: "text-slate-300 hover:bg-white/[0.06] border border-white/10",
    danger: "border border-rose-500/35 text-rose-300 hover:bg-rose-500/10",
  };
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition
        active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

const toneMap: Record<string, string> = {
  gold: "bg-gold-500/12 text-gold-300 border-gold-500/25",
  green: "bg-emerald-500/12 text-emerald-300 border-emerald-500/25",
  red: "bg-rose-500/12 text-rose-300 border-rose-500/25",
  blue: "bg-sky-500/12 text-sky-300 border-sky-500/25",
  amber: "bg-amber-500/12 text-amber-300 border-amber-500/25",
  slate: "bg-white/[0.06] text-slate-300 border-white/10",
  violet: "bg-violet-500/12 text-violet-300 border-violet-500/25",
};

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: keyof typeof toneMap }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${toneMap[tone]}`}
    >
      {children}
    </span>
  );
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const dims = size === "sm" ? "h-8 w-8 text-[11px]" : size === "lg" ? "h-14 w-14 text-base" : "h-10 w-10 text-xs";
  return (
    <div
      className={`${dims} shrink-0 rounded-full grid place-items-center font-semibold tracking-wide
        bg-gradient-to-br from-gold-500/25 to-ink-700 text-gold-200 border border-gold-500/25`}
    >
      {initials(name)}
    </div>
  );
}

export function Modal({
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
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6">
      <div className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm animate-fadeIn" onClick={onClose} />
      <div
        className={`relative w-full ${wide ? "max-w-3xl" : "max-w-xl"} max-h-[92vh] flex flex-col
          rounded-t-3xl sm:rounded-3xl border border-white/10 bg-ink-900 shadow-luxe animate-popIn overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-white/[0.07] bg-ink-900 shrink-0">
          <div className="min-w-0">
            <h3 className="font-display text-2xl text-slate-50 leading-tight break-words">{title}</h3>
            {subtitle && <p className="text-xs text-slate-400 mt-1 break-words">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] transition shrink-0"
            aria-label="Tutup"
          >
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Cari…",
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input pl-10"
      />
    </div>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  meta?: string;
}

/** Dropdown with a search box, for long lists such as students or teachers. */
export function SearchSelect({
  value,
  onChange,
  options,
  placeholder = "Pilih…",
  searchPlaceholder = "Cari nama…",
  className = "",
  disabled = false,
  allowEmpty,
  emptyLabel = "Semua",
}: {
  value: string;
  onChange: (v: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
  disabled?: boolean;
  allowEmpty?: boolean;
  emptyLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(t);
    }
    setQ("");
  }, [open]);

  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return options;
    return options.filter((o) => o.label.toLowerCase().includes(t) || (o.meta ?? "").toLowerCase().includes(t));
  }, [options, q]);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="input flex items-center justify-between gap-2 text-left disabled:opacity-50 disabled:pointer-events-none"
      >
        <span className={`truncate ${selected ? "text-slate-100" : "text-slate-500"}`}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown size={15} className={`shrink-0 text-slate-500 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 rounded-xl border border-white/10 bg-ink-900 p-2 shadow-luxe animate-popIn">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={searchPlaceholder}
              className="input py-2 pl-8 text-sm"
            />
          </div>
          <div role="listbox" className="mt-2 max-h-56 overflow-y-auto">
            {allowEmpty && (
              <button
                type="button"
                onClick={() => pick("")}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-slate-400 hover:bg-white/[0.05]"
              >
                {emptyLabel}
              </button>
            )}
            {filtered.map((o) => {
              const active = o.value === value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => pick(o.value)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                    active ? "bg-gold-500/10 text-gold-300" : "text-slate-200 hover:bg-white/[0.05]"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm">{o.label}</span>
                    {o.meta && <span className="block truncate text-[11px] text-slate-500">{o.meta}</span>}
                  </span>
                  {active && <Check size={14} className="shrink-0" />}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="px-2.5 py-6 text-center text-xs text-slate-500">Tidak ada hasil untuk “{q}”.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="h-14 w-14 rounded-2xl grid place-items-center bg-white/[0.04] border border-white/10 mb-4">
        <Inbox size={22} className="text-slate-500" />
      </div>
      <p className="text-slate-200 font-medium">{title}</p>
      {description && <p className="text-sm text-slate-500 mt-1 max-w-sm">{description}</p>}
    </div>
  );
}

export function Progress({ value, tone = "gold" }: { value: number; tone?: "gold" | "green" | "blue" | "red" }) {
  const colors = {
    gold: "from-gold-400 to-gold-600",
    green: "from-emerald-400 to-emerald-600",
    blue: "from-sky-400 to-blue-600",
    red: "from-rose-400 to-rose-600",
  };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
      <div
        className={`h-full rounded-full bg-gradient-to-r ${colors[tone]} transition-all duration-700`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { key: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex gap-1 overflow-x-auto no-scrollbar rounded-xl border border-white/10 bg-ink-950/50 p-1">
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-sm transition ${
            value === t.key
              ? "bg-gradient-to-b from-gold-400/95 to-gold-600 text-white font-medium shadow"
              : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.05]"
          }`}
        >
          {t.label}
          {typeof t.count === "number" && (
            <span className={`ml-2 text-[11px] ${value === t.key ? "text-white/80" : "text-slate-500"}`}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
