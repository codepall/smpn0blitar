import { useMemo, useState } from "react";
import { HeartHandshake, Shuffle, Users2, GraduationCap, Search, ChevronDown, AlertTriangle } from "lucide-react";
import { confirmDialog } from "../lib/dialog";
import { useStore } from "../store";
import { PageHeader, Card, Badge, Button, Avatar, SearchInput, EmptyState } from "../components/ui";

export default function Mentors() {
  const { data, save, replace, notify } = useStore();
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const classById = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);
  const activeTeachers = useMemo(() => data.teachers.filter((t) => t.status === "Aktif"), [data.teachers]);
  const activeStudents = useMemo(() => data.students.filter((s) => s.status === "Aktif"), [data.students]);

  const groups = useMemo(() => {
    const text = q.trim().toLowerCase();
    return activeTeachers
      .map((teacher) => {
        const students = activeStudents.filter(
          (s) => s.mentorId === teacher.id && (!text || s.name.toLowerCase().includes(text) || s.nis.includes(text)),
        );
        return { teacher, students };
      })
      .filter((g) => !text || g.students.length > 0 || g.teacher.name.toLowerCase().includes(text))
      .sort((a, b) => b.students.length - a.students.length || a.teacher.name.localeCompare(b.teacher.name));
  }, [activeTeachers, activeStudents, q]);

  const assigned = activeStudents.filter((s) => s.mentorId).length;
  const withoutMentor = activeStudents.length - assigned;
  const average = activeTeachers.length ? Math.round((assigned / activeTeachers.length) * 10) / 10 : 0;

  /** Acak ulang: setiap siswa dapat satu guru wali, satu guru memegang beberapa siswa. */
  const randomize = async () => {
    if (activeTeachers.length === 0) return notify("Belum ada guru aktif.", "error");
    if (
      !(await confirmDialog({
        title: "Acak ulang guru wali?",
        message: `Pembagian guru wali untuk ${activeStudents.length} siswa akan diganti dan tidak bisa dikembalikan.`,
        confirmLabel: "Acak ulang",
      }))
    )
      return;
    const pool = [...activeTeachers];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let index = 0;
    const next = data.students.map((s) => {
      if (s.status !== "Aktif") return s;
      const teacher = pool[index % pool.length];
      index += 1;
      return { ...s, mentorId: teacher.id };
    });
    replace("students", next);
    notify(`Guru wali diacak ulang untuk ${index} siswa.`);
  };

  const changeMentor = (studentId: string, mentorId: string) => {
    const student = data.students.find((s) => s.id === studentId);
    if (!student) return;
    save("students", { ...student, mentorId });
    notify(`Guru wali ${student.name} diganti.`);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Akademik"
        title="Guru Wali"
        description="Setiap siswa punya satu guru pendamping sampai lulus. Satu guru boleh mendampingi beberapa siswa."
        action={<Button onClick={randomize}><Shuffle size={15} /> Acak Guru Wali</Button>}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Guru Wali", v: String(groups.filter((g) => g.students.length > 0).length), i: HeartHandshake, tone: "text-slate-50" },
          { l: "Siswa Terbimbing", v: String(assigned), i: Users2, tone: "text-sky-600" },
          { l: "Rata-rata / Guru", v: String(average), i: GraduationCap, tone: "text-emerald-600" },
          { l: "Belum Punya Wali", v: String(withoutMentor), i: AlertTriangle, tone: withoutMentor ? "text-rose-600" : "text-emerald-600" },
        ].map((s) => (
          <Card key={s.l} className="px-5 py-4 animate-fadeUp">
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{s.l}</p>
              <s.i size={15} className="text-slate-500" />
            </div>
            <p className={`text-xl font-semibold mt-1.5 ${s.tone}`}>{s.v}</p>
          </Card>
        ))}
      </div>

      <Card className="p-4 md:p-5 mb-5">
        <div className="flex flex-col md:flex-row gap-3 md:items-center">
          <SearchInput value={q} onChange={setQ} placeholder="Cari nama siswa atau guru…" className="w-full md:w-80" />
          <div className="md:ml-auto flex flex-wrap gap-2 text-[11px]">
            <Badge tone="gold">Pembagian acak</Badge>
            <Badge tone="green">Satu siswa satu wali</Badge>
          </div>
        </div>
      </Card>

      {groups.length === 0 ? (
        <Card><EmptyState title="Tidak ada guru wali" description="Ubah pencarian atau tambah guru aktif." /></Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {groups.map(({ teacher, students }) => {
            const open = openId === teacher.id;
            return (
              <Card key={teacher.id} className="p-5 animate-fadeUp">
                <div className="flex items-start gap-3">
                  <Avatar name={teacher.name} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-100 truncate">{teacher.name}</p>
                    <p className="text-[11px] text-slate-500">{teacher.subject} · NIP {teacher.nip}</p>
                  </div>
                  <Badge tone={students.length ? "gold" : "slate"}>{students.length} siswa</Badge>
                </div>

                <div className="mt-3 space-y-1.5">
                  {students.slice(0, open ? students.length : 4).map((s) => (
                    <div key={s.id} className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5">
                      <span className="text-xs text-slate-300 truncate flex-1">{s.name}</span>
                      <span className="text-[10px] text-slate-500 shrink-0">{classById.get(s.classId)}</span>
                      {open && (
                        <select
                          value={s.mentorId ?? ""}
                          onChange={(e) => changeMentor(s.id, e.target.value)}
                          className="input py-1 text-[10px] w-32 shrink-0"
                          title="Ganti guru wali"
                        >
                          {activeTeachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      )}
                    </div>
                  ))}
                  {students.length === 0 && <p className="text-[11px] text-slate-500">Belum ada siswa terbimbing.</p>}
                </div>

                {students.length > 4 && (
                  <button
                    onClick={() => setOpenId(open ? null : teacher.id)}
                    className="mt-3 inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-gold-300"
                  >
                    <ChevronDown size={12} className={open ? "rotate-180 transition-transform" : "transition-transform"} />
                    {open ? "Ringkas daftar" : `Lihat semua ${students.length} siswa`}
                  </button>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
