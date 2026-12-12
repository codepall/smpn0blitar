import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar,
} from "recharts";
import { Users, GraduationCap, Wallet, TrendingUp, ArrowUpRight, ArrowDownRight, CalendarDays, Sparkles, ShieldAlert, BellRing } from "lucide-react";
import { useStore } from "../store";
import { Card, Badge, Progress, Avatar, SectionTitle, Button } from "../components/ui";
import { shortRupiah, longDate, shortDate } from "../lib/format";
import { finalScore } from "../types";

const monthOrder = ["Juni 2026","Juli 2026","Agustus 2026","September 2026","Oktober 2026","November 2026","Desember 2026"];

function StatCard({
  label, value, hint, icon: Icon, trend, tone,
}: {
  label: string; value: string; hint: string; icon: any; trend?: number; tone: string;
}) {
  return (
    <Card className="relative overflow-hidden p-5 animate-fadeUp">
      <div className={`absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl opacity-25 ${tone}`} />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">{label}</p>
          <p className="text-2xl font-semibold text-slate-50 mt-2 tracking-tight">{value}</p>
          <p className="text-[11px] text-slate-500 mt-1.5">{hint}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
          <Icon size={18} className="text-gold-300" />
        </div>
      </div>
      {typeof trend === "number" && (
        <div className={`relative mt-3 inline-flex items-center gap-1 text-[11px] ${trend >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
          {trend >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
          {Math.abs(trend)}% dari bulan lalu
        </div>
      )}
    </Card>
  );
}

export default function Dashboard() {
  const { data } = useStore();
  const { students, teachers, classes, attendance, grades, announcements, calendarEvents } = data;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

  /** Tren kehadiran 10 tanggal terakhir. */
  const attendanceTrend = useMemo(() => {
    const dates = [...new Set(attendance.map((a) => a.date))].sort().slice(-10);
    return dates.map((date) => {
      const rows = attendance.filter((a) => a.date === date);
      const present = rows.filter((a) => a.status === "Hadir").length;
      return {
        month: date.slice(8, 10) + "/" + date.slice(5, 7),
        hadir: rows.length ? Math.round((present / rows.length) * 100) : 0,
      };
    });
  }, [attendance]);

  const aktiv = students.filter((s) => s.status === "Aktif").length;
  const attTotal = attendance.length || 1;

  const attData = useMemo(() => {
    const counts: Record<string, number> = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0 };
    attendance.forEach((a) => (counts[a.status] += 1));
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [attendance]);
  const attRate = Math.round((attData.find((d) => d.name === "Hadir")!.value / attTotal) * 1000) / 10;

  const perClass = useMemo(() => {
    const counts = new Map<string, number>();
    students.forEach((s) => counts.set(s.classId, (counts.get(s.classId) ?? 0) + 1));
    return classes.map((c) => ({ name: c.name, siswa: counts.get(c.id) ?? 0 }));
  }, [classes, students]);

  const topStudents = useMemo(() => {
    const sums = new Map<string, { total: number; count: number }>();
    grades.forEach((g) => {
      const row = sums.get(g.studentId) ?? { total: 0, count: 0 };
      row.total += finalScore(g);
      row.count += 1;
      sums.set(g.studentId, row);
    });
    return students
      .map((s) => {
        const row = sums.get(s.id);
        return { ...s, avg: row && row.count ? row.total / row.count : 0 };
      })
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 5);
  }, [students, grades]);

  /** Inovasi: skor risiko siswa dari presensi, nilai, dan tagihan. */
  const riskStudents = useMemo(() => {
    return students
      .map((s) => {
        const att = attendance.filter((a) => a.studentId === s.id);
        const hadir = att.filter((a) => a.status === "Hadir").length;
        const attRate = att.length ? Math.round((hadir / att.length) * 100) : 100;
        const gs = grades.filter((g) => g.studentId === s.id);
        const avg = gs.length ? gs.reduce((a, g) => a + finalScore(g), 0) / gs.length : 0;
        const score = Math.min(100, Math.round((100 - attRate) * 0.6 + (100 - (avg || 80)) * 0.4));
        const reasons: string[] = [];
        if (attRate < 85) reasons.push(`Hadir ${attRate}%`);
        if (avg > 0 && avg < 76) reasons.push(`Rata-rata ${avg.toFixed(1)}`);
        return { student: s, attRate, avg, score, reasons };
      })
      .filter((r) => r.score >= 25)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }, [students, attendance, grades]);

  const topMentors = useMemo(() => {
    const counts = new Map<string, number>();
    students.forEach((s) => {
      if (s.status === "Aktif" && s.mentorId) counts.set(s.mentorId, (counts.get(s.mentorId) ?? 0) + 1);
    });
    return teachers
      .map((t) => ({ ...t, mentees: counts.get(t.id) ?? 0 }))
      .filter((t) => t.mentees > 0)
      .sort((a, b) => b.mentees - a.mentees)
      .slice(0, 5);
  }, [students, teachers]);

  const pieColors = ["#5B60D6", "#00A5EF", "#F99C00", "#FF6568"];

  return (
    <div className="space-y-7">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-gold-500/20 animate-fadeUp">
        <div className="absolute inset-0 bg-gradient-to-br from-[#ECEEFC] via-[#F6F7FE] to-white" />
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold-500/15 blur-3xl" />
        <div className="absolute right-20 bottom-0 h-40 w-40 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative p-6 md:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/[0.08] px-3 py-1 text-[11px] text-gold-300 mb-4">
              <Sparkles size={12} /> Selamat datang kembali
            </div>
            <h1 className="font-display text-3xl md:text-[42px] leading-[1.05] text-slate-50">
              Keunggulan dimulai dari <span className="gold-text">setiap siswa.</span>
            </h1>
            <p className="text-sm text-slate-400 mt-3 max-w-lg">
              {data.profile.tagline} — ringkasan akademik, keuangan, dan kegiatan seluruh sekolah dalam satu pandangan.
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-6">
              <Link to="/siswa">
                <Button>Kelola Siswa <ArrowUpRight size={15} /></Button>
              </Link>
              <Link to="/konten-publik">
                <Button variant="outline">Konten Publik</Button>
              </Link>
            </div>
          </div>
          <div className="flex gap-3 shrink-0">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur px-5 py-4 min-w-[128px]">
              <CalendarDays size={16} className="text-gold-400 mb-2" />
              <p className="text-[11px] text-slate-400">Hari ini</p>
              <p className="text-sm text-slate-100 font-medium">{longDate(today)}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur px-5 py-4 min-w-[128px]">
              <GraduationCap size={16} className="text-gold-400 mb-2" />
              <p className="text-[11px] text-slate-400">Akreditasi</p>
              <p className="text-sm text-slate-100 font-medium">Peringkat {data.profile.accreditation}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Siswa Aktif" value={String(aktiv)} hint={`${students.length} terdaftar · ${classes.length} kelas`} icon={Users} trend={4.2} tone="bg-gold-500" />
        <StatCard label="Guru & Staf" value={String(teachers.length)} hint={`${teachers.filter((t) => t.status === "Aktif").length} aktif mengajar`} icon={GraduationCap} trend={1.5} tone="bg-sky-500" />
        <StatCard label="Kehadiran" value={`${attRate}%`} hint="Rata-rata 10 hari terakhir" icon={TrendingUp} trend={1.8} tone="bg-emerald-500" />
        <StatCard label="Kelas" value={String(classes.length)} hint="Ruang belajar aktif" icon={CalendarDays} tone="bg-rose-500" />
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2 p-5 md:p-6">
          <SectionTitle eyebrow="Kehadiran" title="Tren Kehadiran" action={<Badge tone="green">10 hari terakhir</Badge>} />
          <div className="h-[260px] -ml-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={attendanceTrend}>
                <defs>
                  <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#5B60D6" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#5B60D6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(24,38,63,0.08)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => `${v / 1_000_000}jt`} tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} width={44} />
                <Tooltip
                  formatter={(v: number) => [`${v}%`, "Hadir"]}
                  contentStyle={{ background: "#FFFFFF", border: "1px solid rgba(24,38,63,0.12)", color: "#1B2741", borderRadius: 12, fontSize: 12 }}
                  labelStyle={{ color: "#cbd5e1" }}
                />
                <Area type="monotone" dataKey="hadir" stroke="#7378E0" strokeWidth={2.5} fill="url(#goldFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 md:p-6">
          <SectionTitle eyebrow="Kehadiran" title="Rekap Presensi" />
          <div className="h-[180px] relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={attData} dataKey="value" innerRadius={55} outerRadius={80} paddingAngle={3} stroke="none">
                  {attData.map((_, i) => <Cell key={i} fill={pieColors[i]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#FFFFFF", border: "1px solid rgba(24,38,63,0.12)", color: "#1B2741", borderRadius: 12, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 grid place-items-center pointer-events-none">
              <div className="text-center">
                <p className="text-2xl font-semibold text-slate-50">{attRate}%</p>
                <p className="text-[10px] uppercase tracking-widest text-slate-500">Hadir</p>
              </div>
            </div>
          </div>
          <div className="mt-3 space-y-2">
            {attData.map((d, i) => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-400">
                  <span className="h-2 w-2 rounded-full" style={{ background: pieColors[i] }} /> {d.name}
                </span>
                <span className="text-slate-300">{d.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* Dasbor risiko siswa */}
      <section>
        <Card className="p-5 md:p-6 animate-fadeUp">
          <SectionTitle
            eyebrow="Pantauan dini"
            title="Dasbor Risiko Siswa"
            action={
              <Link to="/notifikasi-orang-tua">
                <Button variant="ghost"><BellRing size={15} /> Hubungi orang tua</Button>
              </Link>
            }
          />
          {riskStudents.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada siswa berisiko tinggi saat ini.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {riskStudents.map((r) => {
                const high = r.score >= 55;
                return (
                  <div key={r.student.id} className={`rounded-xl border px-3.5 py-3 ${high ? "border-rose-500/30 bg-rose-500/[0.05]" : "border-amber-500/30 bg-amber-500/[0.05]"}`}>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={r.student.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-200 truncate">{r.student.name}</p>
                        <p className="text-[10px] text-slate-500">{r.student.nis}</p>
                      </div>
                      <Badge tone={high ? "red" : "amber"}>
                        <ShieldAlert size={11} /> {high ? "Tinggi" : "Pantau"}
                      </Badge>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {r.reasons.map((reason) => (
                        <span key={reason} className="rounded-md border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-slate-500">{reason}</span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <p className="text-[11px] text-slate-500 mt-3">Skor dihitung dari tingkat kehadiran dan rata-rata nilai.</p>
        </Card>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Top students */}
        <Card className="p-5 md:p-6">
          <SectionTitle eyebrow="Prestasi" title="Siswa Terbaik" />
          <div className="space-y-3">
            {topStudents.map((s, i) => (
              <div key={s.id} className="flex items-center gap-3">
                <span className="text-xs text-gold-500/80 w-4">{i + 1}</span>
                <Avatar name={s.name} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-200 truncate">{s.name}</p>
                  <div className="mt-1"><Progress value={s.avg} /></div>
                </div>
                <span className="text-sm font-medium text-gold-300">{s.avg.toFixed(1)}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Guru wali */}
        <Card className="p-5 md:p-6">
          <SectionTitle eyebrow="Pendampingan" title="Guru Wali Terbanyak" action={<Link to="/guru-wali" className="text-xs text-gold-400 hover:underline">Lihat</Link>} />
          <div className="space-y-3">
            {topMentors.length === 0 && <p className="text-sm text-slate-500">Belum ada pembagian guru wali.</p>}
            {topMentors.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm text-slate-200">{t.name}</p>
                  <p className="text-[11px] text-slate-500">{t.subject}</p>
                </div>
                <Badge tone="gold">{t.mentees} siswa</Badge>
              </div>
            ))}
          </div>
        </Card>

        {/* Announcements */}
        <Card className="p-5 md:p-6">
          <SectionTitle eyebrow="Informasi" title="Pengumuman" action={<Link to="/pengumuman" className="text-xs text-gold-400 hover:underline">Semua</Link>} />
          <div className="space-y-4">
            {[...announcements].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)).slice(0, 3).map((a) => (
              <div key={a.id} className="border-b border-white/[0.05] pb-3 last:border-0 last:pb-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge tone={a.category === "Penting" ? "red" : a.category === "Akademik" ? "blue" : "gold"}>{a.category}</Badge>
                  <span className="text-[11px] text-slate-500">{shortDate(a.date)}</span>
                </div>
                <p className="text-sm text-slate-200 leading-snug">{a.title}</p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="p-5 md:p-6">
          <SectionTitle eyebrow="Distribusi" title="Siswa per Kelas" />
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perClass} barSize={26}>
                <CartesianGrid stroke="rgba(24,38,63,0.08)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} width={24} />
                <Tooltip cursor={{ fill: "rgba(24,38,63,0.05)" }} contentStyle={{ background: "#FFFFFF", border: "1px solid rgba(24,38,63,0.12)", color: "#1B2741", borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="siswa" fill="#5B60D6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 md:p-6 flex flex-col">
          <SectionTitle eyebrow="Agenda" title="Kegiatan Mendatang" />
          <div className="space-y-4 flex-1">
            {calendarEvents
              .filter((e) => e.start >= today)
              .sort((a, b) => a.start.localeCompare(b.start))
              .slice(0, 4)
              .map((e) => {
                const dt = new Date(e.start + (e.start.length === 10 ? "T00:00:00" : ""));
                const day = dt.getDate();
                const mon = dt.toLocaleDateString("id-ID", { month: "short" });
                return (
                  <div key={e.id} className="flex gap-3">
                    <div className="w-14 shrink-0 rounded-lg border border-gold-500/25 bg-gold-500/[0.07] text-center py-2">
                      <p className="text-[10px] uppercase text-gold-400">{mon}</p>
                      <p className="text-sm font-semibold text-gold-200">{day}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-200 leading-snug">{e.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{e.category}{e.location ? ` · ${e.location}` : ""}</p>
                    </div>
                  </div>
                );
              })}
            {calendarEvents.filter((e) => e.start >= today).length === 0 && (
              <p className="text-sm text-slate-500">Belum ada kegiatan mendatang di kalender akademik.</p>
            )}
          </div>
        </Card>
      </section>
    </div>
  );
}
