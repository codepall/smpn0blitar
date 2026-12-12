import { useMemo, useState } from "react";
import { Plus, Pin, PinOff, Pencil, Trash2, Megaphone } from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, Field, SearchInput, Tabs, EmptyState } from "../components/ui";
import { longDate } from "../lib/format";
import type { Announcement } from "../types";

const tones: Record<Announcement["category"], "gold" | "blue" | "red" | "slate"> = {
  Akademik: "blue", Kegiatan: "gold", Penting: "red", Umum: "slate",
};

const blank = (): Announcement => ({
  id: "", title: "", body: "", date: new Date().toISOString().slice(0, 10),
  category: "Umum", pinned: false, author: "Administrator",
});

export default function Announcements() {
  const { data, save, remove, notify } = useStore();
  const [tab, setTab] = useState<"Semua" | Announcement["category"]>("Semua");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState<Announcement | null>(null);

  const filtered = useMemo(() => {
    const t = q.toLowerCase();
    return [...data.announcements]
      .filter((a) => (tab === "Semua" || a.category === tab) && (!t || a.title.toLowerCase().includes(t) || a.body.toLowerCase().includes(t)))
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.date.localeCompare(a.date));
  }, [data.announcements, tab, q]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.title || !editing.body) return notify("Judul dan isi pengumuman wajib diisi.", "error");
    save("announcements", { ...editing, id: editing.id || uid("n") });
    notify(editing.id ? "Pengumuman diperbarui." : "Pengumuman diterbitkan.");
    setEditing(null);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Administrasi"
        title="Pengumuman"
        description="Sampaikan informasi resmi kepada siswa, guru, dan orang tua."
        action={<Button onClick={() => setEditing(blank())}><Plus size={16} /> Buat Pengumuman</Button>}
      />

      <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-5">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "Semua", label: "Semua", count: data.announcements.length },
            ...(["Akademik", "Kegiatan", "Penting", "Umum"] as const).map((c) => ({
              key: c, label: c, count: data.announcements.filter((a) => a.category === c).length,
            })),
          ]}
        />
        <SearchInput value={q} onChange={setQ} placeholder="Cari pengumuman…" className="w-full lg:w-72 lg:ml-auto" />
      </div>

      {filtered.length === 0 ? (
        <Card><EmptyState title="Belum ada pengumuman" description="Buat pengumuman pertama untuk sekolah." /></Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((a) => (
            <Card key={a.id} className={`p-5 md:p-6 animate-fadeUp ${a.pinned ? "border-gold-500/25" : ""}`}>
              <div className="flex flex-col md:flex-row md:items-start gap-4">
                <div className="h-11 w-11 rounded-xl border border-gold-500/25 bg-gold-500/[0.08] grid place-items-center shrink-0">
                  <Megaphone size={18} className="text-gold-300" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <Badge tone={tones[a.category]}>{a.category}</Badge>
                    {a.pinned && <Badge tone="gold"><Pin size={10} /> Disematkan</Badge>}
                    <span className="text-[11px] text-slate-500">{longDate(a.date)} · {a.author}</span>
                  </div>
                  <h3 className="font-display text-xl text-slate-50 leading-snug">{a.title}</h3>
                  <p className="text-sm text-slate-400 mt-2 leading-relaxed">{a.body}</p>
                </div>
                <div className="flex md:flex-col gap-1 shrink-0">
                  <button onClick={() => save("announcements", { ...a, pinned: !a.pinned })} title={a.pinned ? "Lepas sematan" : "Sematkan"} className="p-2 rounded-lg text-slate-400 hover:text-gold-300 hover:bg-white/[0.06]">
                    {a.pinned ? <PinOff size={15} /> : <Pin size={15} />}
                  </button>
                  <button onClick={() => setEditing(a)} className="p-2 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-white/[0.06]"><Pencil size={15} /></button>
                  <button onClick={() => setDeleting(a)} className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-white/[0.06]"><Trash2 size={15} /></button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Ubah Pengumuman" : "Pengumuman Baru"} wide>
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <Field label="Judul"><input className="input" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Kategori">
                <select className="input" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value as Announcement["category"] })}>
                  {["Akademik", "Kegiatan", "Penting", "Umum"].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Tanggal"><input type="date" className="input" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} /></Field>
            </div>
            <Field label="Isi"><textarea className="input min-h-32" value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} /></Field>
            <Field label="Penulis / Unit"><input className="input" value={editing.author} onChange={(e) => setEditing({ ...editing, author: e.target.value })} /></Field>
            <label className="flex items-center gap-2.5 text-sm text-slate-300">
              <input type="checkbox" checked={editing.pinned} onChange={(e) => setEditing({ ...editing, pinned: e.target.checked })} className="h-4 w-4 rounded border-white/20 bg-ink-950 accent-[#5B60D6]" />
              Sematkan di bagian atas
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button type="submit">{editing.id ? "Simpan Perubahan" : "Terbitkan"}</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Hapus pengumuman?">
        {deleting && (
          <div>
            <p className="text-sm text-slate-300">"{deleting.title}" akan dihapus permanen.</p>
            <div className="flex justify-end gap-2 mt-6">
              <Button variant="ghost" onClick={() => setDeleting(null)}>Batal</Button>
              <Button variant="danger" onClick={() => { remove("announcements", deleting.id); notify("Pengumuman dihapus.", "info"); setDeleting(null); }}>Hapus</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
