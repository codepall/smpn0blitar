import { useMemo, useState } from "react";
import { FileCheck2, Printer, Send, Save, Award, AlertTriangle, Users2, GraduationCap, Calculator, HeartHandshake, BookOpenCheck } from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, SearchInput, Field, EmptyState, Avatar, Progress } from "../components/ui";
import { finalScore, gradeLetter, reportScore, DEFAULT_WEIGHTS, type ReportCard, type ReportWeights, type Student, type Grade } from "../types";

const SEMESTER = "Ganjil 2026/2027";
const PASS = 75;

export default function ReportCards() {
  const { data, save, notify } = useStore();
  const [classId, setClassId] = useState(data.classes[0]?.id ?? "");
  const [q, setQ] = useState("");
  const [detail, setDetail] = useState<Student | null>(null);
  const [note, setNote] = useState("");
  const [sikap, setSikap] = useState(80);
  const [pembelajaran, setPembelajaran] = useState(80);
  const [weights, setWeights] = useState<ReportWeights>(DEFAULT_WEIGHTS);

  const className = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);
  const homeroom = useMemo(
    () => new Map(data.classes.map((c) => [c.id, data.teachers.find((t) => t.id === c.homeroomId)?.name ?? "—"])),
    [data.classes, data.teachers],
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
  const attendanceByStudent = useMemo(() => {
    const map = new Map<string, { hadir: number; total: number }>();
    data.attendance.forEach((a) => {
      const row = map.get(a.studentId) ?? { hadir: 0, total: 0 };
      row.total += 1;
      if (a.status === "Hadir") row.hadir += 1;
      map.set(a.studentId, row);
    });
    return map;
  }, [data.attendance]);
  const cardKey = (studentId: string) => `${studentId}|${SEMESTER}`;
  const cards = useMemo(() => new Map(data.reportCards.filter((c) => c.semester === SEMESTER).map((c) => [cardKey(c.studentId), c])), [data.reportCards]);

  const average = (studentId: string) => {
    const list = gradesByStudent.get(studentId) ?? [];
    if (!list.length) return 0;
    return Math.round((list.reduce((a, g) => a + finalScore(g), 0) / list.length) * 10) / 10;
  };

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.students
      .filter((s) => s.classId === classId && s.status === "Aktif")
      .filter((s) => !t || s.name.toLowerCase().includes(t) || s.nis.includes(t))
      .map((s) => ({
        student: s,
        avg: average(s.id),
        att: attendanceByStudent.get(s.id) ?? { hadir: 0, total: 0 },
        card: cards.get(cardKey(s.id)),
      }))
      .sort((a, b) => b.avg - a.avg)
      .map((r, i) => ({ ...r, rank: i + 1 }));
  }, [data.students, classId, q, gradesByStudent, attendanceByStudent, cards]);

  const classAvg = rows.length ? Math.round((rows.reduce((a, r) => a + r.avg, 0) / rows.length) * 10) / 10 : 0;
  const ready = rows.filter((r) => r.card && r.card.status !== "Draft").length;
  const sent = rows.filter((r) => r.card?.status === "Terkirim").length;
  const attention = rows.filter((r) => r.avg < PASS).length;

  const detailGrades = detail ? gradesByStudent.get(detail.id) ?? [] : [];
  const detailAvg = detail ? average(detail.id) : 0;
  const detailAtt = detail ? attendanceByStudent.get(detail.id) ?? { hadir: 0, total: 0 } : { hadir: 0, total: 0 };
  const detailCard = detail ? cards.get(cardKey(detail.id)) : undefined;
  const detailRapor = detail
    ? detailGrades.length
      ? Math.round((detailGrades.reduce((a, g) => a + reportScore(g, sikap, pembelajaran, weights), 0) / detailGrades.length) * 10) / 10
      : 0
    : 0;
  const weightTotal = weights.exam + weights.sikap + weights.pembelajaran;

  const openDetail = (s: Student) => {
    const card = cards.get(cardKey(s.id));
    setDetail(s);
    setNote(card?.note ?? "");
    setSikap(card?.sikap ?? 80);
    setPembelajaran(card?.pembelajaran ?? 80);
    setWeights(card?.weights ?? DEFAULT_WEIGHTS);
  };

  const upsertCard = (status: ReportCard["status"], msg: string) => {
    if (!detail) return;
    const existing = cards.get(cardKey(detail.id));
    save("reportCards", {
      id: existing?.id ?? uid("rc"),
      studentId: detail.id,
      semester: SEMESTER,
      note,
      status,
      sikap,
      pembelajaran,
      weights,
    });
    notify(msg);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Akademik"
        title="E-Rapor"
        description="Rapor digital per kelas. Nilai ujian, sikap, dan pembelajaran digabung oleh kalkulator rapor."
        action={<Badge tone="gold"><FileCheck2 size={13} /> Semester {SEMESTER}</Badge>}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Siswa di Kelas", v: rows.length, i: Users2, tone: "text-slate-50" },
          { l: "Rata-rata Kelas", v: classAvg || "—", i: GraduationCap, tone: "text-gold-300" },
          { l: "Rapor Siap", v: `${ready} · ${sent} terkirim`, i: FileCheck2, tone: "text-emerald-300" },
          { l: "Perlu Perhatian", v: attention, i: AlertTriangle, tone: "text-rose-300" },
        ].map((s) => (
          <Card key={s.l} className="px-5 py-4">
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
          <select value={classId} onChange={(e) => setClassId(e.target.value)} className="input md:w-52">
            {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.level}</option>)}
          </select>
          <SearchInput value={q} onChange={setQ} placeholder="Cari siswa atau NIS…" className="w-full md:w-72" />
          <span className="md:ml-auto self-center text-xs text-slate-500">Wali kelas: {homeroom.get(classId)}</span>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[860px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                <th className="px-5 py-3.5 font-medium text-center">Rank</th>
                <th className="px-4 py-3.5 font-medium">Siswa</th>
                <th className="px-4 py-3.5 font-medium">NIS</th>
                <th className="px-4 py-3.5 font-medium">Rata-rata</th>
                <th className="px-4 py-3.5 font-medium">Kehadiran</th>
                <th className="px-4 py-3.5 font-medium">Status Rapor</th>
                <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const rate = r.att.total ? Math.round((r.att.hadir / r.att.total) * 100) : 0;
                return (
                  <tr key={r.student.id} className="table-row">
                    <td className="px-5 py-3 text-center">
                      <span className={`inline-grid place-items-center h-7 w-7 rounded-lg text-[11px] font-semibold ${r.rank <= 3 ? "bg-gold-500/15 text-gold-300 border border-gold-500/25" : "text-slate-400 border border-white/10"}`}>{r.rank}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={r.student.name} size="sm" />
                        <div className="min-w-0">
                          <p className="text-slate-200 truncate">{r.student.name}</p>
                          <p className="text-[11px] text-slate-500">{r.student.gender === "L" ? "Laki-laki" : "Perempuan"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{r.student.nis}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-semibold ${r.avg >= 85 ? "text-emerald-300" : r.avg >= PASS ? "text-slate-100" : "text-rose-300"}`}>{r.avg || "—"}</span>
                        {r.avg > 0 && <Badge tone={r.avg >= 85 ? "green" : r.avg >= 70 ? "blue" : "red"}>{gradeLetter(r.avg)}</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 w-36">
                        <Progress value={rate} tone={rate >= 90 ? "green" : rate >= 75 ? "gold" : "red"} />
                        <span className="text-[11px] text-slate-400 w-9 text-right">{rate}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={r.card?.status === "Terkirim" ? "green" : r.card?.status === "Siap" ? "blue" : "slate"}>
                        {r.card?.status ?? "Draft"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={() => openDetail(r.student)} className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-gold-500/30 text-gold-300 px-2.5 py-1.5 hover:bg-gold-500/10">
                        <FileCheck2 size={12} /> Lihat Rapor
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <EmptyState title="Belum ada siswa" description="Pilih kelas lain atau ubah pencarian." />}
      </Card>

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title="Rapor Peserta Didik"
        subtitle={detail ? `${detail.name} · ${detail.nis} · ${className.get(detail.classId) ?? ""}` : undefined}
        wide
      >
        {detail && (
          <div className="space-y-5">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div><p className="text-slate-500">Sekolah</p><p className="text-slate-200 mt-0.5">{data.profile.name}</p></div>
              <div><p className="text-slate-500">Kelas</p><p className="text-slate-200 mt-0.5">{className.get(detail.classId)}</p></div>
              <div><p className="text-slate-500">Semester</p><p className="text-slate-200 mt-0.5">{SEMESTER}</p></div>
              <div><p className="text-slate-500">Wali Kelas</p><p className="text-slate-200 mt-0.5">{homeroom.get(detail.classId)}</p></div>
            </div>

            <div className="rounded-xl border border-white/10 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[560px]">
                  <thead>
                    <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06] bg-white/[0.02]">
                      <th className="px-4 py-3 font-medium">Mata Pelajaran</th>
                      <th className="px-3 py-3 font-medium text-center">Tugas</th>
                      <th className="px-3 py-3 font-medium text-center">UTS</th>
                      <th className="px-3 py-3 font-medium text-center">UAS</th>
                      <th className="px-3 py-3 font-medium text-center">Akhir</th>
                      <th className="px-4 py-3 font-medium text-center">Predikat</th>
                      <th className="px-4 py-3 font-medium text-center">Rapor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailGrades.map((g) => {
                      const score = finalScore(g);
                      return (
                        <tr key={g.id} className="border-b border-white/[0.05]">
                          <td className="px-4 py-2.5 text-slate-200">{g.subject}</td>
                          <td className="px-3 py-2.5 text-center text-slate-400">{g.assignment}</td>
                          <td className="px-3 py-2.5 text-center text-slate-400">{g.midterm}</td>
                          <td className="px-3 py-2.5 text-center text-slate-400">{g.final}</td>
                          <td className={`px-3 py-2.5 text-center font-semibold ${score >= PASS ? "text-slate-100" : "text-rose-300"}`}>{score}</td>
                          <td className="px-4 py-2.5 text-center">
                            <Badge tone={score >= 85 ? "green" : score >= 70 ? "blue" : "red"}>{gradeLetter(score)}</Badge>
                          </td>
                          <td className="px-4 py-2.5 text-center font-semibold text-gold-300">{reportScore(g, sikap, pembelajaran, weights)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {detailGrades.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-500">Belum ada nilai untuk siswa ini.</p>}
            </div>

            <div className="rounded-xl border border-gold-500/25 bg-gold-500/[0.05] p-4 space-y-4">
              <div className="flex items-start gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-gold-500/15 border border-gold-500/25 grid place-items-center shrink-0">
                  <Calculator size={16} className="text-gold-300" />
                </div>
                <div>
                  <p className="text-sm text-slate-100">Kalkulator nilai rapor</p>
                  <p className="text-[11px] text-slate-500">Nilai ujian, sikap, dan pembelajaran digabung sesuai bobot. Total bobot harus 100%.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="label flex items-center gap-1.5"><HeartHandshake size={12} /> Nilai sikap</span>
                  <div className="flex items-center gap-2">
                    <input type="number" min={0} max={100} className="input" value={sikap} onChange={(e) => setSikap(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} />
                    <Badge tone={sikap >= 85 ? "green" : sikap >= 75 ? "blue" : "amber"}>{gradeLetter(sikap)}</Badge>
                  </div>
                </label>
                <label className="block">
                  <span className="label flex items-center gap-1.5"><BookOpenCheck size={12} /> Nilai pembelajaran</span>
                  <div className="flex items-center gap-2">
                    <input type="number" min={0} max={100} className="input" value={pembelajaran} onChange={(e) => setPembelajaran(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} />
                    <Badge tone={pembelajaran >= 85 ? "green" : pembelajaran >= 75 ? "blue" : "amber"}>{gradeLetter(pembelajaran)}</Badge>
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {([
                  { key: "exam" as const, label: "Ujian" },
                  { key: "sikap" as const, label: "Sikap" },
                  { key: "pembelajaran" as const, label: "Pembelajaran" },
                ]).map((w) => (
                  <label key={w.key} className="block">
                    <span className="text-[10px] uppercase tracking-[0.14em] text-slate-500">{w.label} (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className="input mt-1"
                      value={weights[w.key]}
                      onChange={(e) => setWeights({ ...weights, [w.key]: Math.max(0, Number(e.target.value) || 0) })}
                    />
                  </label>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3.5 py-2.5">
                <p className={`text-[11px] ${weightTotal === 100 ? "text-slate-500" : "text-amber-300"}`}>
                  Total bobot: {weightTotal}% {weightTotal === 100 ? "(pas)" : "— sesuaikan agar 100%"}
                </p>
                <p className="text-sm text-slate-300">
                  Rata-rata rapor: <span className="text-lg font-semibold text-gold-300">{detailRapor || "—"}</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Rata-rata</p>
                <p className="text-2xl font-semibold text-gold-300 mt-1">{detailAvg || "—"}</p>
                <p className="text-[11px] text-slate-500">dari {detailGrades.length} mata pelajaran</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Kehadiran</p>
                <p className="text-2xl font-semibold text-slate-50 mt-1">
                  {detailAtt.total ? Math.round((detailAtt.hadir / detailAtt.total) * 100) : 0}%
                </p>
                <p className="text-[11px] text-slate-500">{detailAtt.hadir} hadir dari {detailAtt.total} hari</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Status Rapor</p>
                <p className="text-lg font-semibold text-slate-50 mt-1.5">{detailCard?.status ?? "Draft"}</p>
                <p className="text-[11px] text-slate-500">{detailCard ? "tersimpan" : "belum disimpan"}</p>
              </div>
            </div>

            <Field label="Catatan wali kelas">
              <textarea className="input min-h-[84px]" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: Prestasi baik, pertahankan sikap dan kedisiplinan." />
            </Field>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => { if (detailGrades.length) notify("Rapor dikirim ke pencetakan.", "info"); window.print(); }}>
                <Printer size={15} /> Cetak
              </Button>
              <Button variant="outline" onClick={() => upsertCard("Draft", "Catatan rapor disimpan.")}>
                <Save size={15} /> Simpan Catatan
              </Button>
              <Button variant="ghost" onClick={() => upsertCard("Siap", "Rapor ditandai siap.")}>
                <Award size={15} /> Tandai Siap
              </Button>
              <Button onClick={() => upsertCard("Terkirim", "Rapor dikirim ke orang tua.")}>
                <Send size={15} /> Kirim ke Orang Tua
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
