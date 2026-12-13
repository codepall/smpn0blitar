import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { confirmDialog } from "../lib/dialog";
import { Check, Clock, HeartPulse, UserX, Save, CalendarCheck, Eraser, Eye, EyeOff, MessageSquareText, BellRing, Download } from "lucide-react";
import { useStore } from "../store";
import { PageHeader, Card, Badge, Button, Avatar, Progress, Tabs } from "../components/ui";
import * as XLSX from "xlsx";
import { longDate } from "../lib/format";
import type { AttendanceStatus } from "../types";

const statusConfig: { key: AttendanceStatus; label: string; icon: any; active: string; idle: string; row: string }[] = [
  {
    key: "Hadir", label: "Hadir", icon: Check,
    active: "border-emerald-500 bg-emerald-500 text-white shadow-[0_6px_16px_-8px_rgba(16,185,129,0.9)]",
    idle: "border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10",
    row: "border-l-emerald-500 bg-emerald-500/[0.045]",
  },
  {
    key: "Izin", label: "Izin", icon: Clock,
    active: "border-sky-500 bg-sky-500 text-white shadow-[0_6px_16px_-8px_rgba(14,165,233,0.9)]",
    idle: "border-sky-500/30 text-sky-600 hover:bg-sky-500/10",
    row: "border-l-sky-500 bg-sky-500/[0.045]",
  },
  {
    key: "Sakit", label: "Sakit", icon: HeartPulse,
    active: "border-amber-500 bg-amber-500 text-white shadow-[0_6px_16px_-8px_rgba(245,158,11,0.9)]",
    idle: "border-amber-500/30 text-amber-600 hover:bg-amber-500/10",
    row: "border-l-amber-500 bg-amber-500/[0.05]",
  },
  {
    key: "Alpa", label: "Alpa", icon: UserX,
    active: "border-rose-500 bg-rose-500 text-white shadow-[0_6px_16px_-8px_rgba(244,63,94,0.9)]",
    idle: "border-rose-500/30 text-rose-600 hover:bg-rose-500/10",
    row: "border-l-rose-500 bg-rose-500/[0.045]",
  },
];

export default function Attendance() {
  const { data, save, remove, notify } = useStore();
  const [classId, setClassId] = useState(data.classes[0]?.id ?? "");
  const [date, setDate] = useState(new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }));
  const [view, setView] = useState<"harian" | "rekap">("harian");
  const [showAllNotes, setShowAllNotes] = useState(false);
  const [openNotes, setOpenNotes] = useState<string[]>([]);

  const toggleNote = (studentId: string) =>
    setOpenNotes((list) => (list.includes(studentId) ? list.filter((id) => id !== studentId) : [...list, studentId]));

  const students = useMemo(
    () => data.students.filter((s) => s.classId === classId && s.status === "Aktif"),
    [data.students, classId],
  );

  const dayIndex = useMemo(() => {
    const map = new Map<string, (typeof data.attendance)[number]>();
    data.attendance.forEach((a) => {
      if (a.date === date) map.set(a.studentId, a);
    });
    return map;
  }, [data.attendance, date]);

  const recordFor = (studentId: string) => dayIndex.get(studentId);

  const exportAttendance = () => {
    const studentById = new Map(data.students.map((s) => [s.id, s]));
    const rows = data.attendance
      .filter((a) => (classId === "all" || studentById.get(a.studentId)?.classId === classId))
      .map((a) => {
        const s = studentById.get(a.studentId);
        const cls = data.classes.find((c) => c.id === s?.classId);
        return { Tanggal: a.date, NIS: s?.nis ?? "", Nama: s?.name ?? "", Kelas: cls?.name ?? "", Status: a.status, Keterangan: a.note };
      });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Presensi");
    XLSX.writeFile(wb, "presensi.xlsx");
    notify("Data presensi diekspor ke XLSX.", "info");
  };

  const setStatus = (studentId: string, status: AttendanceStatus) => {
    const existing = recordFor(studentId);
    const keep = status === "Izin" || status === "Sakit";
    save("attendance", {
      id: existing?.id ?? `${studentId}-${date}`,
      studentId, date, status, note: keep ? (existing?.note ?? "") : "",
    });
  };

  const setNote = (studentId: string, note: string) => {
    const existing = recordFor(studentId);
    if (!existing) return;
    save("attendance", { ...existing, note });
  };

  const markAll = () => {
    students.forEach((s) => save("attendance", { id: recordFor(s.id)?.id ?? `${s.id}-${date}`, studentId: s.id, date, status: "Hadir", note: "" }));
    notify("Semua siswa ditandai hadir.");
  };

  const clearAll = async () => {
    const marked = students.filter((s) => recordFor(s.id));
    if (marked.length === 0) return notify("Belum ada presensi untuk dikosongkan.", "info");
    if (!(await confirmDialog({ title: "Kosongkan presensi?", message: `Presensi ${longDate(date)} akan dihapus (${marked.length} catatan).`, tone: "danger", confirmLabel: "Kosongkan" }))) return;
    marked.forEach((s) => {
      const r = recordFor(s.id);
      if (r) remove("attendance", r.id);
    });
    notify("Presensi hari ini dikosongkan.", "info");
  };

  const dayStats = statusConfig.map((c) => ({
    ...c,
    count: students.filter((s) => recordFor(s.id)?.status === c.key).length,
  }));
  const marked = dayStats.reduce((a, b) => a + b.count, 0);

  const recap = useMemo(() => {
    const rows = new Map(students.map((s) => [s.id, { hadir: 0, izin: 0, sakit: 0, alpa: 0, total: 0 }]));
    data.attendance.forEach((a) => {
      const row = rows.get(a.studentId);
      if (!row) return;
      row.total += 1;
      if (a.status === "Hadir") row.hadir += 1;
      else if (a.status === "Izin") row.izin += 1;
      else if (a.status === "Sakit") row.sakit += 1;
      else row.alpa += 1;
    });
    return students.map((s) => {
      const row = rows.get(s.id)!;
      return {
        student: s, total: row.total, hadir: row.hadir, izin: row.izin, sakit: row.sakit, alpa: row.alpa,
        rate: row.total ? Math.round((row.hadir / row.total) * 100) : 0,
      };
    });
  }, [students, data.attendance]);

  return (
    <div>
      <PageHeader
        eyebrow="Akademik"
        title="Presensi"
        description="Catat kehadiran harian dan pantau rekap kehadiran per siswa, termasuk alasan izin atau sakit."
        action={<div className="flex items-center gap-2"><Button variant="ghost" onClick={exportAttendance}><Download size={15} /> Ekspor</Button><Badge tone="gold"><CalendarCheck size={13} /> {longDate(date)}</Badge></div>}
      />

      <Card className="p-4 md:p-5 mb-5">
        <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-3">
          <select value={classId} onChange={(e) => setClassId(e.target.value)} className="input lg:w-52">
            {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input lg:w-48" />
          <Tabs value={view} onChange={setView} tabs={[{ key: "harian", label: "Presensi Harian" }, { key: "rekap", label: "Rekap" }]} />
          {view === "harian" ? (
            <div className="lg:ml-auto flex flex-wrap gap-2">
              <Button variant="ghost" onClick={markAll} className="whitespace-nowrap">Tandai Semua Hadir</Button>
              <Button variant="ghost" onClick={clearAll} className="whitespace-nowrap"><Eraser size={15} /> Kosongkan</Button>
              <Button onClick={() => notify(`Presensi ${longDate(date)} tersimpan (${marked}/${students.length} siswa).`)} className="whitespace-nowrap"><Save size={15} /> Simpan</Button>
            </div>
          ) : (
            <div className="lg:ml-auto flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => setShowAllNotes((v) => !v)} className="whitespace-nowrap">
                {showAllNotes ? <EyeOff size={15} /> : <Eye size={15} />}
                {showAllNotes ? "Sembunyikan semua alasan" : "Tampilkan semua alasan"}
              </Button>
              <Link to="/notifikasi-orang-tua">
                <Button variant="outline"><BellRing size={15} /> Notifikasi orang tua</Button>
              </Link>
            </div>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {dayStats.map((s) => (
          <Card key={s.key} className="px-5 py-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{s.label}</p>
              <s.icon size={15} className="text-slate-500" />
            </div>
            <p className="text-2xl font-semibold text-slate-50 mt-1">{s.count}</p>
            <div className="mt-2"><Progress value={students.length ? (s.count / students.length) * 100 : 0} tone={s.key === "Hadir" ? "green" : s.key === "Sakit" ? "gold" : s.key === "Izin" ? "blue" : "red"} /></div>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        {view === "harian" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[900px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-5 py-3.5 font-medium">Siswa</th>
                  <th className="px-4 py-3.5 font-medium">NIS</th>
                  <th className="px-4 py-3.5 font-medium">Alasan / Keterangan</th>
                  <th className="px-5 py-3.5 font-medium text-right">Status Kehadiran</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const record = recordFor(s.id);
                  const current = record?.status;
                  const noteNeeded = current === "Izin" || current === "Sakit";
                  const tone = statusConfig.find((c) => c.key === current);
                  return (
                    <tr key={s.id} className={`table-row border-l-2 ${tone ? tone.row : "border-l-transparent"}`}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3"><Avatar name={s.name} size="sm" /><p className="text-slate-200">{s.name}</p></div>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{s.nis}</td>
                      <td className="px-4 py-3">
                        <input
                          value={record?.note ?? ""}
                          onChange={(e) => setNote(s.id, e.target.value)}
                          disabled={!noteNeeded}
                          placeholder={noteNeeded ? (current === "Sakit" ? "Contoh: demam, surat dokter" : "Contoh: acara keluarga") : "Pilih Izin atau Sakit"}
                          className={`input w-56 py-1.5 text-xs ${noteNeeded ? "" : "opacity-45 cursor-not-allowed"}`}
                        />
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          {statusConfig.map((c) => {
                            const active = current === c.key;
                            return (
                              <button
                                key={c.key}
                                type="button"
                                onClick={() => setStatus(s.id, c.key)}
                                aria-pressed={active}
                                className={`status-pill ${active ? c.active : c.idle}`}
                              >
                                <c.icon size={12} /> {c.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {students.length === 0 && <p className="p-10 text-center text-sm text-slate-500">Belum ada siswa aktif di kelas ini.</p>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[940px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-5 py-3.5 font-medium">Siswa</th>
                  <th className="px-4 py-3.5 font-medium text-center">Hadir</th>
                  <th className="px-4 py-3.5 font-medium text-center">Izin</th>
                  <th className="px-4 py-3.5 font-medium text-center">Sakit</th>
                  <th className="px-4 py-3.5 font-medium text-center">Alpa</th>
                  <th className="px-4 py-3.5 font-medium">
                    <span className="inline-flex items-center gap-1.5"><MessageSquareText size={12} /> Alasan izin/sakit</span>
                  </th>
                  <th className="px-5 py-3.5 font-medium">Persentase</th>
                </tr>
              </thead>
              <tbody>
                {recap.map((r) => (
                  <tr key={r.student.id} className="table-row">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3"><Avatar name={r.student.name} size="sm" /><p className="text-slate-200">{r.student.name}</p></div>
                    </td>
                    <td className="px-4 py-3 text-center text-emerald-300">{r.hadir}</td>
                    <td className="px-4 py-3 text-center text-sky-300">{r.izin}</td>
                    <td className="px-4 py-3 text-center text-amber-300">{r.sakit}</td>
                    <td className="px-4 py-3 text-center text-rose-300">{r.alpa}</td>
                    <td className="px-4 py-3">
                      {(() => {
                        const dayRecord = dayIndex.get(r.student.id);
                        const open = showAllNotes || openNotes.includes(r.student.id);
                        const reason = dayRecord?.note?.trim();
                        if (!open) {
                          return (
                            <button
                              onClick={() => toggleNote(r.student.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-slate-400 hover:bg-white/[0.05] hover:text-slate-200"
                            >
                              <Eye size={12} /> Lihat alasan
                            </button>
                          );
                        }
                        return (
                          <div className="flex items-start gap-2 max-w-[240px]">
                            <span className={`text-xs ${reason ? "text-slate-200" : "text-slate-500 italic"}`}>
                              {reason
                                ? reason
                                : dayRecord?.status === "Izin" || dayRecord?.status === "Sakit"
                                  ? "Tanpa keterangan"
                                  : "—"}
                            </span>
                            {!showAllNotes && (
                              <button
                                onClick={() => toggleNote(r.student.id)}
                                className="shrink-0 text-slate-500 hover:text-slate-300"
                                aria-label="Sembunyikan alasan"
                              >
                                <EyeOff size={12} />
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Progress value={r.rate} tone={r.rate >= 90 ? "green" : r.rate >= 75 ? "gold" : "red"} />
                        <span className="text-xs text-slate-300 w-9 text-right">{r.rate}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
