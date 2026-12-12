import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Mail, Phone, Users } from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, SearchInput, Field, Avatar, EmptyState } from "../components/ui";
import { longDate } from "../lib/format";
import type { Teacher } from "../types";

const blank = (): Teacher => ({
  id: "", nip: "", name: "", gender: "L", subject: "", phone: "", email: "",
  status: "Aktif", joined: "2025-07-15",
});

export default function Teachers() {
  const { data, save, remove, notify } = useStore();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [deleting, setDeleting] = useState<Teacher | null>(null);

  const filtered = useMemo(() => {
    const t = q.toLowerCase();
    return data.teachers.filter((x) => !t || x.name.toLowerCase().includes(t) || x.subject.toLowerCase().includes(t));
  }, [data.teachers, q]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name || !editing.nip || !editing.subject) return notify("Nama, NIP, dan mata pelajaran wajib diisi.", "error");
    save("teachers", { ...editing, id: editing.id || uid("t") });
    notify(editing.id ? "Data guru diperbarui." : "Guru baru ditambahkan.");
    setEditing(null);
  };

  const homeroomOf = (id: string) => data.classes.find((c) => c.homeroomId === id)?.name;

  return (
    <div>
      <PageHeader
        eyebrow="Akademik"
        title="Guru & Staf"
        description="Direktori tenaga pendidik, mata pelajaran, dan penugasan wali kelas."
        action={<Button onClick={() => setEditing(blank())}><Plus size={16} /> Tambah Guru</Button>}
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
        <p className="text-sm text-slate-400">{filtered.length} tenaga pendidik</p>
        <SearchInput value={q} onChange={setQ} placeholder="Cari nama atau mata pelajaran…" className="w-full md:w-80" />
      </div>

      {filtered.length === 0 ? (
        <Card><EmptyState title="Tidak ada guru" description="Coba kata kunci lain." /></Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((t) => (
            <Card key={t.id} className="p-5 group relative overflow-hidden animate-fadeUp">
              <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gold-500/[0.07] blur-2xl" />
              <div className="relative flex items-start gap-3">
                <Avatar name={t.name} />
                <div className="min-w-0 flex-1">
                  <p className="text-slate-100 font-medium truncate">{t.name}</p>
                  <p className="text-xs text-gold-400/90">{t.subject}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">NIP {t.nip}</p>
                </div>
                <Badge tone={t.status === "Aktif" ? "green" : t.status === "Cuti" ? "amber" : "slate"}>{t.status}</Badge>
              </div>

              <div className="relative mt-4 space-y-1.5 text-xs text-slate-400">
                <p className="flex items-center gap-2"><Mail size={13} className="text-slate-500" /> {t.email}</p>
                <p className="flex items-center gap-2"><Phone size={13} className="text-slate-500" /> {t.phone}</p>
                <p className="flex items-center gap-2"><Users size={13} className="text-slate-500" /> {homeroomOf(t.id) ? `Wali kelas ${homeroomOf(t.id)}` : "Guru mata pelajaran"}</p>
              </div>

              <div className="relative mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between">
                <span className="text-[11px] text-slate-500">Bergabung {longDate(t.joined)}</span>
                <div className="flex gap-1">
                  <button onClick={() => setEditing(t)} className="p-2 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-white/[0.06]"><Pencil size={14} /></button>
                  <button onClick={() => setDeleting(t)} className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-white/[0.06]"><Trash2 size={14} /></button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Ubah Data Guru" : "Tambah Guru"} wide>
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Nama Lengkap & Gelar"><input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
              <Field label="NIP"><input className="input" value={editing.nip} onChange={(e) => setEditing({ ...editing, nip: e.target.value })} /></Field>
              <Field label="Mata Pelajaran"><input className="input" value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })} /></Field>
              <Field label="Jenis Kelamin">
                <select className="input" value={editing.gender} onChange={(e) => setEditing({ ...editing, gender: e.target.value as "L" | "P" })}>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </Field>
              <Field label="Email"><input type="email" className="input" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></Field>
              <Field label="Telepon"><input className="input" value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></Field>
              <Field label="Status">
                <select className="input" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as Teacher["status"] })}>
                  {["Aktif", "Cuti", "Pensiun"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Tanggal Bergabung"><input type="date" className="input" value={editing.joined} onChange={(e) => setEditing({ ...editing, joined: e.target.value })} /></Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button type="submit">Simpan</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Hapus guru?" subtitle="Data penugasan terkait akan tetap tersimpan.">
        {deleting && (
          <div>
            <p className="text-sm text-slate-300">Hapus <span className="text-slate-100">{deleting.name}</span> dari direktori?</p>
            <div className="flex justify-end gap-2 mt-6">
              <Button variant="ghost" onClick={() => setDeleting(null)}>Batal</Button>
              <Button variant="danger" onClick={() => { remove("teachers", deleting.id); notify("Guru dihapus.", "info"); setDeleting(null); }}>Hapus</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
