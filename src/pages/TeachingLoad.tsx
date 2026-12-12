import { useMemo, useState } from "react";
import { GraduationCap, Clock, Users2, AlertTriangle, CheckCircle2, BarChart3 } from "lucide-react";
import { useStore } from "../store";
import { PageHeader, Card, Badge, Avatar, Progress, SearchInput, EmptyState } from "../components/ui";
import { DAYS } from "../lib/bell";
import { SUBJECT_STYLE, subjectLabel } from "../lib/scheduleGen";

const STANDARD_MAX = 30;
const STANDARD_MIN = 12;

export default function TeachingLoad() {
  const { data } = useStore();
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("all");
  const [onlyIssue, setOnlyIssue] = useState(false);

  const subjectOptions = useMemo(
    () => [...new Set(data.teachers.map((t) => t.subject))].sort(),
    [data.teachers],
  );

  const rows = useMemo(() => {
    return data.teachers.map((teacher) => {
      const items = data.schedule.filter((s) => s.teacherId === teacher.id);
      return {
        teacher,
        jp: items.length,
        classes: new Set(items.map((i) => i.classId)),
        days: new Set(items.map((i) => i.day)),
        subjects: new Set(items.map((i) => i.subject)),
      };
    });
  }, [data.teachers, data.schedule]);

  const conflicts = useMemo(() => {
    const map = new Map<string, { day: string; start: string; teacherId: string; classes: Set<string> }>();
    data.schedule.forEach((s) => {
      const key = `${s.teacherId}|${s.day}|${s.start}`;
      const found = map.get(key) ?? { day: s.day, start: s.start, teacherId: s.teacherId, classes: new Set<string>() };
      found.classes.add(s.classId);
      map.set(key, found);
    });
    return [...map.values()].filter((c) => c.classes.size > 1);
  }, [data.schedule]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows
      .filter((r) => !t || r.teacher.name.toLowerCase().includes(t))
      .filter((r) => subject === "all" || r.teacher.subject === subject)
      .filter((r) => !onlyIssue || r.jp > STANDARD_MAX || r.jp < STANDARD_MIN)
      .sort((a, b) => b.jp - a.jp || a.teacher.name.localeCompare(b.teacher.name));
  }, [rows, q, subject, onlyIssue]);

  const totalJp = data.schedule.length;
  const average = data.teachers.length ? Math.round((totalJp / data.teachers.length) * 10) / 10 : 0;
  const busy = rows.filter((r) => r.jp > STANDARD_MAX).length;
  const light = rows.filter((r) => r.jp < STANDARD_MIN).length;
  const teacherName = useMemo(() => new Map(data.teachers.map((t) => [t.id, t.name])), [data.teachers]);
  const className = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);

  const perSubject = useMemo(() => {
    const map = new Map<string, number>();
    data.schedule.forEach((s) => map.set(s.subject, (map.get(s.subject) ?? 0) + 1));
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [data.schedule]);

  return (
    <div>
      <PageHeader
        eyebrow="Akademik"
        title="Rekap Beban Mengajar"
        description={`Jam mengajar setiap guru dihitung langsung dari jadwal ${data.profile.academicYear}. Patokan ideal 12–30 JP per minggu.`}
        action={<Badge tone="gold"><Clock size={13} /> {totalJp} JP / minggu</Badge>}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Total JP Sekolah", v: String(totalJp), i: BarChart3, tone: "text-slate-50" },
          { l: "Guru Mengajar", v: String(rows.filter((r) => r.jp > 0).length), i: GraduationCap, tone: "text-sky-600" },
          { l: "Rata-rata / Guru", v: `${average} JP`, i: Users2, tone: "text-emerald-600" },
          { l: "Benturan Jadwal", v: String(conflicts.length), i: AlertTriangle, tone: conflicts.length ? "text-rose-600" : "text-emerald-600" },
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
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <SearchInput value={q} onChange={setQ} placeholder="Cari nama guru…" className="w-full lg:w-72" />
          <select value={subject} onChange={(e) => setSubject(e.target.value)} className="input lg:w-48">
            <option value="all">Semua mapel</option>
            {subjectOptions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button
            type="button"
            onClick={() => setOnlyIssue((v) => !v)}
            className={`status-pill ${onlyIssue ? "border-gold-500 bg-gold-500 text-white" : "border-white/10 text-slate-400 hover:bg-white/[0.05]"}`}
          >
            <AlertTriangle size={12} /> Hanya yang perlu perhatian
          </button>
          <div className="lg:ml-auto flex flex-wrap gap-2 text-[11px]">
            <Badge tone="green">Ideal 12–30 JP</Badge>
            {busy > 0 && <Badge tone="red">{busy} padat</Badge>}
            {light > 0 && <Badge tone="amber">{light} ringan</Badge>}
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden mb-5">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[780px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                <th className="px-5 py-3.5 font-medium">Guru</th>
                <th className="px-4 py-3.5 font-medium">Mapel</th>
                <th className="px-4 py-3.5 font-medium">JP / Minggu</th>
                <th className="px-4 py-3.5 font-medium text-center">Kelas</th>
                <th className="px-4 py-3.5 font-medium text-center">Hari</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const status = r.jp > STANDARD_MAX ? "Padat" : r.jp < STANDARD_MIN ? "Ringan" : "Ideal";
                const tone = status === "Padat" ? "red" : status === "Ringan" ? "amber" : "green";
                return (
                  <tr key={r.teacher.id} className="table-row">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={r.teacher.name} size="sm" />
                        <div className="min-w-0">
                          <p className="text-slate-200 truncate">{r.teacher.name}</p>
                          <p className="text-[11px] text-slate-500">NIP {r.teacher.nip}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{r.teacher.subject}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-24"><Progress value={Math.min(100, (r.jp / STANDARD_MAX) * 100)} tone={status === "Padat" ? "red" : status === "Ringan" ? "gold" : "green"} /></div>
                        <span className="text-xs text-slate-300 whitespace-nowrap">{r.jp} JP</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-slate-300">{r.classes.size}</td>
                    <td className="px-4 py-3 text-center text-xs text-slate-300">{r.days.size}</td>
                    <td className="px-5 py-3"><Badge tone={tone}>{status}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {shown.length === 0 && <EmptyState title="Tidak ada guru" description="Ubah pencarian atau filter mapel." />}
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card className="p-5">
          <p className="text-sm font-medium text-slate-100 inline-flex items-center gap-2"><BarChart3 size={15} className="text-gold-400" /> Sebaran JP per mapel</p>
          <p className="text-xs text-slate-500 mt-0.5">Total jam mengajar semua kelas di sekolah.</p>
          <div className="mt-4 space-y-3">
            {perSubject.map(([name, jp]) => (
              <div key={name}>
                <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                  <span className="text-slate-300 inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SUBJECT_STYLE[name]?.bg ?? "#C7CCD7" }} />
                    {name} <span className="text-slate-600">({subjectLabel(name)})</span>
                  </span>
                  <span className="text-slate-400">{jp} JP</span>
                </div>
                <Progress value={(jp / (perSubject[0]?.[1] || 1)) * 100} tone="gold" />
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-medium text-slate-100 inline-flex items-center gap-2">
            {conflicts.length ? <AlertTriangle size={15} className="text-rose-600" /> : <CheckCircle2 size={15} className="text-emerald-600" />}
            Pemeriksaan benturan jadwal
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Satu guru tidak boleh mengajar dua kelas pada hari dan jam yang sama.</p>
          {conflicts.length === 0 ? (
            <div className="mt-5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] p-4">
              <p className="text-sm text-emerald-700 font-medium inline-flex items-center gap-2"><CheckCircle2 size={15} /> Tidak ada benturan</p>
              <p className="text-[11px] text-slate-500 mt-1">Semua {data.schedule.length} JP terbaca rapi. Jadwal siap dipakai.</p>
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {conflicts.map((c, i) => (
                <div key={i} className="rounded-xl border border-rose-500/25 bg-rose-500/[0.05] p-3">
                  <p className="text-xs font-medium text-rose-700">{teacherName.get(c.teacherId)}</p>
                  <p className="text-[11px] text-slate-500">{c.day}, {c.start} · {[...c.classes].map((id) => className.get(id)).join(", ")}</p>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {DAYS.map((day) => {
              const count = data.schedule.filter((s) => s.day === day).length;
              return (
                <div key={day} className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                  <p className="text-[10px] text-slate-500">{day}</p>
                  <p className="text-sm text-slate-200">{count} <span className="text-[10px] text-slate-500">JP</span></p>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
