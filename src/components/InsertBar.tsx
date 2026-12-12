import { useRef, useState } from "react";
import { ChevronDown, Image as ImageIcon, Plus } from "lucide-react";

const common = ["²", "³", "√", "π", "°", "×", "÷", "≠", "≤", "≥", "±", "→"];

const extra = [
  { label: "Pecahan", items: ["½", "¼", "¾", "⅓", "⅔"] },
  { label: "Yunani", items: ["α", "β", "γ", "Δ", "θ", "λ", "μ", "Ω"] },
  { label: "Lainnya", items: ["∞", "≈", "∫", "∑", "‰", "℃", "_", "…"] },
];

/**
 * Tombol sisip untuk kolom soal. Menaruh simbol di posisi kursor,
 * jadi guru tidak perlu menyalin dari aplikasi lain.
 */
export default function InsertBar({
  textareaRef,
  value,
  onChange,
}: {
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  value: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const insertImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      if (!dataUrl) return;
      insert(`![gambar](${dataUrl})`);
    };
    reader.readAsDataURL(file);
  };

  const insert = (text: string) => {
    const field = textareaRef.current;
    if (!field) {
      onChange(value + text);
      return;
    }
    const start = field.selectionStart ?? value.length;
    const end = field.selectionEnd ?? start;
    const next = value.slice(0, start) + text + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + text.length, start + text.length);
    });
  };

  return (
    <div className="mt-1.5 rounded-xl border border-white/10 bg-white/[0.02] px-2.5 py-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.12em] text-slate-500">
          <Plus size={11} /> Sisipkan
        </span>
        {common.map((symbol) => (
          <button
            key={symbol}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insert(symbol)}
            className="h-7 min-w-7 rounded-md border border-white/10 px-1.5 text-xs text-slate-300 hover:border-gold-500/40 hover:text-gold-300"
            title={`Sisipkan ${symbol}`}
          >
            {symbol}
          </button>
        ))}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) insertImage(file);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-md border border-white/10 px-1.5 py-1 text-[10px] text-slate-400 hover:border-gold-500/40 hover:text-gold-300"
          title="Sisipkan gambar"
        >
          <ImageIcon size={12} /> Gambar
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] text-slate-400 hover:text-gold-300"
        >
          Lebih banyak <ChevronDown size={12} className={open ? "rotate-180 transition-transform" : "transition-transform"} />
        </button>
      </div>
      {open && (
        <div className="mt-2 space-y-1.5 border-t border-white/10 pt-2">
          {extra.map((group) => (
            <div key={group.label} className="flex flex-wrap items-center gap-1.5">
              <span className="w-14 shrink-0 text-[10px] text-slate-500">{group.label}</span>
              {group.items.map((symbol) => (
                <button
                  key={symbol}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insert(symbol)}
                  className="h-7 min-w-7 rounded-md border border-white/10 px-1.5 text-xs text-slate-300 hover:border-gold-500/40 hover:text-gold-300"
                >
                  {symbol}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
