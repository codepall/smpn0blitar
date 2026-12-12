import { useMemo, useState } from "react";
import { Plus, Pencil, DoorOpen, Users, Crown } from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Button, Modal, Field, Avatar, Progress, Badge, SearchSelect } from "../components/ui";
import { finalScore, type ClassRoom } from "../types";

const blank = (): ClassRoom => ({ id: "", name: "", level: "Kelas 7", homeroomId: "", room: "", capacity: 32 });

export default function Classes() {
  const { data, save, notify } = useStore();
  const [editing, setEditing] = useState<ClassRoom | null>(null);

  // Hitung semua statistik kelas dalam satu lintasan saja.
  const stats = useMemo(() => {
    const result = new Map<string, { members: number; girls: number; total: number; grades: number }>();
    data.classes.forEach((c) => result.set(c.id, { members: 0, girls: 0, total: 0, grades: 0 }));
    const activeClass = new Map<string, string>();
    data.students.forEach((s) => {
      if (s.status !== "Aktif") return;
      const row = result.get(s.classId);
      if (!row) return;
      row.members += 1;
      if (s.gender === "P") row.girls += 1;
      activeClass.set(s.id, s.classId);
    });
    data.grades.forEach((g) => {
      const classId = activeClass.get(g.studentId);
      if (!classId) return;
      const row = result.get(classId);
      if (!row) return;
      row.total += finalScore(g);
      row.grades += 1;
    });
    return result;
  }, [data.classes, data.students, data.grades]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name || !editing.room) return notify("Nama kelas dan ruang wajib diisi.", "error");
    save("classes", { ...editing, id: editing.id || uid("c") });
    notify(editing.id ? "Kelas diperbarui." : "Kelas baru dibuat.");
    setEditing(null);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Akademik"
        title="Kelas & Rombel"
        description="Pantau kapasitas, wali kelas, dan komposisi setiap rombongan belajar."
        action={<Button onClick={() => setEditing(blank())}><Plus size={16} /> Buat Kelas</Button>}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {data.classes.map((c) => {
          const st = stats.get(c.id) ?? { members: 0, girls: 0, total: 0, grades: 0 };
          const members = st.members;
          const girls = st.girls;
          const homeroom = data.teachers.find((t) => t.id === c.homeroomId);
          const avg = st.grades ? st.total / st.grades : 0;
          const fill = Math.round((members / c.capacity) * 100);

          return (
            <Card key={c.id} className="p-5 animate-fadeUp relative overflow-hidden" >
              <div className="absolute right-0 top-0 h-24 w-24 rounded-bl-[60px] bg-gradient-to-br from-gold-500/15 to-transparent" />
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-gold-500/80">{c.level}</p>
                  <h3 className="font-display text-2xl text-slate-50 mt-1">{c.name}</h3>
                </div>
                <button onClick={() => setEditing(c)} className="p-2 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-white/[0.06]"><Pencil size={15} /></button>
              </div>

              <div className="mt-4 flex items-center gap-2 text-sm text-slate-400">
                <DoorOpen size={15} className="text-slate-500" /> Ruang {c.room}
                <span className="mx-1 text-slate-700">·</span>
                <Users size={15} className="text-slate-500" /> {members}/{c.capacity}
              </div>

              <div className="mt-3">
                <div className="flex justify-between text-[11px] text-slate-500 mb-1.5">
                  <span>Kapasitas terisi</span><span>{fill}%</span>
                </div>
                <Progress value={fill} tone={fill >= 100 ? "red" : "gold"} />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] py-2">
                  <p className="text-lg text-slate-100">{members - girls}</p>
                  <p className="text-[10px] text-slate-500">Putra</p>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] py-2">
                  <p className="text-lg text-slate-100">{girls}</p>
                  <p className="text-[10px] text-slate-500">Putri</p>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] py-2">
                  <p className="text-lg text-gold-300">{avg.toFixed(1)}</p>
                  <p className="text-[10px] text-slate-500">Rata-rata</p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center gap-2.5">
                <Avatar name={homeroom?.name ?? "?"} size="sm" />
                <div className="min-w-0">
                  <p className="text-xs text-slate-300 truncate flex items-center gap-1"><Crown size={11} className="text-gold-500" /> {homeroom?.name ?? "Belum ada wali kelas"}</p>
                  <p className="text-[10px] text-slate-500">Wali kelas</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6 p-5">
        <p className="text-sm text-slate-300 mb-3">Ringkasan rombel</p>
        <div className="flex flex-wrap gap-2">
          {["Kelas 7", "Kelas 8", "Kelas 9"].map((level) => {
            const list = data.classes.filter((c) => c.level === level);
            const s = list.reduce((a, c) => a + (stats.get(c.id)?.members ?? 0), 0);
            return <Badge key={level} tone="gold">{level}: {list.length} kelas · {s} siswa</Badge>;
          })}
        </div>
      </Card>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Ubah Kelas" : "Buat Kelas Baru"}>
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <Field label="Nama Kelas"><input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Contoh: 7A" /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Tingkat">
                <select className="input" value={editing.level} onChange={(e) => setEditing({ ...editing, level: e.target.value })}>
                  {["Kelas 7", "Kelas 8", "Kelas 9"].map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </Field>
              <Field label="Ruang"><input className="input" value={editing.room} onChange={(e) => setEditing({ ...editing, room: e.target.value })} placeholder="R-103" /></Field>
              <Field label="Wali Kelas">
                <SearchSelect
                  value={editing.homeroomId}
                  onChange={(v) => setEditing({ ...editing, homeroomId: v })}
                  options={data.teachers.map((t) => ({ value: t.id, label: t.name, meta: t.subject }))}
                  placeholder="Pilih guru"
                  searchPlaceholder="Cari nama guru…"
                  allowEmpty
                  emptyLabel="Belum ditentukan"
                />
              </Field>
              <Field label="Kapasitas"><input type="number" className="input" value={editing.capacity} onChange={(e) => setEditing({ ...editing, capacity: Number(e.target.value) })} /></Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button type="submit">Simpan</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
