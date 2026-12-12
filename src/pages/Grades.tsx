import { useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Pencil, Award, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useStore } from "../store";
import { PageHeader, Card, Badge, Button, Modal, Field, Avatar, Progress, EmptyState } from "../components/ui";
import { finalScore, gradeLetter, type Grade } from "../types";
import * as XLSX from "xlsx";

export default function Grades() {
  const { data, save, notify } = useStore();
  const [classId, setClassId] = useState(data.classes[0]?.id ?? "");
  const [subject, setSubject] = useState("all");
  const [editing, setEditing] = useState<Grade | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 10;

  const students = useMemo(
    () => data.students.filter((s) => s.classId === classId && s.status === "Aktif"),
    [data.students, classId],
  );

  const gradesByStudent = useMemo(() => {
    const map = new Map<string, Grade[]>();
    data.grades.forEach((g) => {
      const list = map.get(g.studentId);
      if (list) list.push(g);
      else map.set(g.studentId, [g]);
    });
    return map;
  }, [data.grades]);

  const rows = useMemo(() => {
    return students.map((s) => {
      const list = gradesByStudent.get(s.id) ?? [];
      const relevant = subject === "all" ? list : list.filter((g) => g.subject === subject);
      const avg = relevant.length ? relevant.reduce((a, b) => a + finalScore(b), 0) / relevant.length : 0;
      return { student: s, grades: relevant, avg };
    }).sort((a, b) => b.avg - a.avg);
  }, [students, gradesByStudent, subject]);

  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const safePage = Math.min(page, pages);
  const visible = rows.slice((safePage - 1) * perPage, safePage * perPage);

  const subjects = useMemo(() => [...new Set(data.grades.map((g) => g.subject))], [data.grades]);

  const classAvg = rows.length ? rows.reduce((a, b) => a + b.avg, 0) / rows.length : 0;
  const passed = rows.filter((r) => r.avg >= 75).length;

  const subjectChart = useMemo(() => {
    const totals = new Map<string, { sum: number; count: number }>();
    const ids = new Set(students.map((s) => s.id));
    data.grades.forEach((g) => {
      if (!ids.has(g.studentId)) return;
      const row = totals.get(g.subject) ?? { sum: 0, count: 0 };
      row.sum += finalScore(g);
      row.count += 1;
      totals.set(g.subject, row);
    });
    return subjects.map((sub) => {
      const row = totals.get(sub);
      return {
        subject: sub.length > 10 ? sub.slice(0, 9) + "…" : sub,
        nilai: row && row.count ? Number((row.sum / row.count).toFixed(1)) : 0,
      };
    });
  }, [subjects, data.grades, students]);

  const openEdit = (studentId: string, subjectName: string) => {
    const existing = data.grades.find((g) => g.studentId === studentId && g.subject === subjectName);
    if (existing) return setEditing({ ...existing });
    setEditing({
      id: "", studentId, subject: subjectName, semester: `Ganjil ${data.profile.academicYear}`,
      assignment: 75, midterm: 75, final: 75,
    });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const clamp = (n: number) => Math.max(0, Math.min(100, Number(n) || 0));
    save("grades", { ...editing, assignment: clamp(editing.assignment), midterm: clamp(editing.midterm), final: clamp(editing.final) });
    notify("Nilai disimpan.");
    setEditing(null);
  };

  const studentName = (id: string) => data.students.find((s) => s.id === id)?.name ?? "—";

  const exportGrades = () => {
    const studentById = new Map(data.students.map((s) => [s.id, s]));
    const classObj = data.classes.find((c) => c.id === classId);
    const rows = data.grades
      .filter((g) => {
        const s = studentById.get(g.studentId);
        if (!s || s.classId !== classId) return false;
        if (subject !== "all" && g.subject !== subject) return false;
        return true;
      })
      .map((g) => {
        const s = studentById.get(g.studentId)!;
        const f = finalScore(g);
        return {
          NIS: s.nis, Nama: s.name, Kelas: classObj?.name ?? "", "Mata Pelajaran": g.subject,
          Semester: g.semester, Tugas: g.assignment, UTS: g.midterm, UAS: g.final,
          Akhir: f, Huruf: gradeLetter(f),
        };
      });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Nilai");
    XLSX.writeFile(wb, `nilai-${(classObj?.name ?? "kelas").replace(/[^a-z0-9]/gi, "-")}.xlsx`);
    notify("Data nilai diekspor ke XLSX.", "info");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Akademik"
        title="Nilai Akademik"
        description={`Rekap nilai semester ${data.profile.semester} ${data.profile.academicYear}. Bobot: tugas 30%, UTS 30%, UAS 40%.`}
        action={<Button variant="ghost" onClick={exportGrades}><Download size={15} /> Ekspor</Button>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Rata-rata Kelas", v: classAvg.toFixed(1), tone: "text-gold-300" },
          { l: "Siswa Tuntas", v: `${passed}/${rows.length}`, tone: "text-emerald-300" },
          { l: "Nilai Tertinggi", v: rows[0]?.avg.toFixed(1) ?? "—", tone: "text-sky-300" },
          { l: "Mata Pelajaran", v: String(subjects.length), tone: "text-slate-100" },
        ].map((s) => (
          <Card key={s.l} className="px-5 py-4">
            <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{s.l}</p>
            <p className={`text-2xl font-semibold mt-1 ${s.tone}`}>{s.v}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-5">
        <Card className="xl:col-span-2 p-5">
          <p className="text-[11px] uppercase tracking-[0.18em] text-gold-500/80 mb-4">Rata-rata nilai per mata pelajaran</p>
          <div className="h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChart} barSize={22}>
                <CartesianGrid stroke="rgba(24,38,63,0.08)" vertical={false} />
                <XAxis dataKey="subject" tick={{ fill: "#64748b", fontSize: 9 }} axisLine={false} tickLine={false} interval={0} angle={-20} textAnchor="end" height={54} />
                <YAxis domain={[0, 100]} tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} width={28} />
                <Tooltip cursor={{ fill: "rgba(24,38,63,0.05)" }} contentStyle={{ background: "#FFFFFF", border: "1px solid rgba(24,38,63,0.12)", color: "#1B2741", borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="nilai" fill="#5B60D6" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-[11px] uppercase tracking-[0.18em] text-gold-500/80 mb-4">Peringkat kelas</p>
          <div className="space-y-3">
            {rows.slice(0, 5).map((r, i) => (
              <div key={r.student.id} className="flex items-center gap-3">
                <span className={`text-xs w-4 ${i === 0 ? "text-gold-400" : "text-slate-500"}`}>{i + 1}</span>
                <Avatar name={r.student.name} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-200 truncate">{r.student.name}</p>
                  <div className="mt-1"><Progress value={r.avg} /></div>
                </div>
                <span className="text-xs text-gold-300">{r.avg.toFixed(1)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 md:p-5 flex flex-col sm:flex-row gap-3 border-b border-white/[0.06]">
          <select value={classId} onChange={(e) => { setClassId(e.target.value); setPage(1); }} className="input sm:w-52">
            {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={subject} onChange={(e) => { setSubject(e.target.value); setPage(1); }} className="input sm:w-56">
            <option value="all">Semua mata pelajaran</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <Badge tone="gold"><Award size={12} /> Limit tuntas: 75</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[820px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                <th className="px-5 py-3.5 font-medium">Siswa</th>
                <th className="px-4 py-3.5 font-medium">Mata Pelajaran</th>
                <th className="px-4 py-3.5 font-medium text-center">Tugas</th>
                <th className="px-4 py-3.5 font-medium text-center">UTS</th>
                <th className="px-4 py-3.5 font-medium text-center">UAS</th>
                <th className="px-4 py-3.5 font-medium text-center">Akhir</th>
                <th className="px-4 py-3.5 font-medium text-center">Huruf</th>
                <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {visible.flatMap((r) => {
                if (r.grades.length === 0) {
                  return [(
                    <tr key={r.student.id} className="table-row">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3"><Avatar name={r.student.name} size="sm" /><p className="text-slate-200">{r.student.name}</p></div>
                      </td>
                      <td className="px-4 py-3 text-slate-500" colSpan={6}>Belum ada nilai tercatat</td>
                      <td className="px-5 py-3 text-right">
                        <Button variant="ghost" className="!px-3 !py-1.5 !text-xs" onClick={() => openEdit(r.student.id, subjects[0])}>Isi Nilai</Button>
                      </td>
                    </tr>
                  )];
                }
                return r.grades.map((g) => {
                  const f = finalScore(g);
                  const letter = gradeLetter(f);
                  return (
                    <tr key={g.id} className="table-row">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={r.student.name} size="sm" />
                          <div>
                            <p className="text-slate-200">{r.student.name}</p>
                            <p className="text-[11px] text-slate-500">{r.student.nis}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-300">{g.subject}</td>
                      <td className="px-4 py-3 text-center text-slate-400">{g.assignment}</td>
                      <td className="px-4 py-3 text-center text-slate-400">{g.midterm}</td>
                      <td className="px-4 py-3 text-center text-slate-400">{g.final}</td>
                      <td className="px-4 py-3 text-center font-medium text-slate-100">{f}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge tone={letter === "A" ? "green" : letter === "B" ? "blue" : letter === "C" ? "gold" : letter === "D" ? "amber" : "red"}>{letter}</Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button onClick={() => openEdit(r.student.id, g.subject)} className="p-2 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-white/[0.06]"><Pencil size={14} /></button>
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <EmptyState title="Belum ada siswa aktif di kelas ini" />}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-4 border-t border-white/[0.06]">
          <p className="text-xs text-slate-500">
            Menampilkan siswa {(safePage - 1) * perPage + 1}–{Math.min(safePage * perPage, rows.length)} dari {rows.length}
          </p>
          <div className="flex items-center gap-2">
            <button onClick={() => setPage(Math.max(1, safePage - 1))} disabled={safePage <= 1} className="p-2 rounded-lg border border-white/10 text-slate-400 disabled:opacity-40 hover:bg-white/[0.05]"><ChevronLeft size={15} /></button>
            <span className="text-xs text-slate-400 min-w-16 text-center">{safePage} / {pages}</span>
            <button onClick={() => setPage(Math.min(pages, safePage + 1))} disabled={safePage >= pages} className="p-2 rounded-lg border border-white/10 text-slate-400 disabled:opacity-40 hover:bg-white/[0.05]"><ChevronRight size={15} /></button>
          </div>
        </div>
      </Card>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Input Nilai" subtitle={editing ? `${studentName(editing.studentId)} · ${editing.subject}` : undefined}>
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <Field label="Tugas (30%)"><input type="number" min={0} max={100} className="input" value={editing.assignment} onChange={(e) => setEditing({ ...editing, assignment: Number(e.target.value) })} /></Field>
              <Field label="UTS (30%)"><input type="number" min={0} max={100} className="input" value={editing.midterm} onChange={(e) => setEditing({ ...editing, midterm: Number(e.target.value) })} /></Field>
              <Field label="UAS (40%)"><input type="number" min={0} max={100} className="input" value={editing.final} onChange={(e) => setEditing({ ...editing, final: Number(e.target.value) })} /></Field>
            </div>
            <Field label="Mata Pelajaran">
              <select className="input" value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })}>
                {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <div className="rounded-xl border border-gold-500/20 bg-gold-500/[0.06] px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-slate-300">Nilai akhir</span>
              <span className="text-lg text-gold-300 font-semibold">
                {finalScore(editing)} <span className="text-xs">({gradeLetter(finalScore(editing))})</span>
              </span>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button type="submit">Simpan Nilai</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
