import { useMemo, useState } from "react";
import { confirmDialog } from "../lib/dialog";
import {
  BellRing, Send, Users2, MessageSquareText, Sparkles, Wallet, GraduationCap, CalendarX2,
  Smartphone, Printer, CheckCircle2, Megaphone, ShieldAlert, BookOpen, Download,
} from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, SearchInput, SearchSelect, Field, Tabs, EmptyState, Avatar, Progress } from "../components/ui";
import { longDate, shortDate } from "../lib/format";
import * as XLSX from "xlsx";
import type { ParentNotice } from "../types";

const TODAY = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
const categories: ParentNotice["category"][] = ["Kehadiran", "Nilai", "Umum", "Tata Tertib", "Perpustakaan"];

const categoryTone: Record<ParentNotice["category"], "green" | "red" | "amber" | "blue" | "violet"> = {
  Kehadiran: "red",
  Nilai: "blue",
  Tagihan: "amber",
  Umum: "green",
  "Tata Tertib": "red",
  Perpustakaan: "violet",
};

export default function ParentNotices() {
  const { data, save, notify } = useStore();
  const [view, setView] = useState<"kirim" | "riwayat">("kirim");
  const [studentId, setStudentId] = useState("");
  const [category, setCategory] = useState<ParentNotice["category"]>("Kehadiran");
  const [channel, setChannel] = useState<ParentNotice["channel"]>("WhatsApp");
  const [message, setMessage] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | ParentNotice["category"]>("all");

  const className = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);
  const studentById = useMemo(() => new Map(data.students.map((s) => [s.id, s])), [data.students]);
  const selected = studentId ? studentById.get(studentId) : undefined;

  const notices = useMemo(
    () => [...data.parentNotices].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
    [data.parentNotices],
  );

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return notices.filter((n) => {
      const s = studentById.get(n.studentId);
      const okQ = !t || (s?.name ?? "").toLowerCase().includes(t) || n.message.toLowerCase().includes(t);
      const okF = filter === "all" || n.category === filter;
      return okQ && okF;
    });
  }, [notices, q, filter, studentById]);

  const options = useMemo(
    () =>
      data.students
        .filter((s) => s.status === "Aktif")
        .map((s) => ({ value: s.id, label: s.name, meta: `${className.get(s.classId) ?? "—"} · ${s.nis}` })),
    [data.students, className],
  );

  const todayAbsent = useMemo(() => {
    const ids = new Set(data.attendance.filter((a) => a.date === TODAY && a.status !== "Hadir").map((a) => a.studentId));
    return data.students.filter((s) => ids.has(s.id));
  }, [data.attendance, data.students]);

  const fill = (kind: ParentNotice["category"]) => {
    if (!selected) return notify("Pilih siswa dulu, lalu susun pesan.", "error");
    const parent = selected.parentName || "Bapak/Ibu";
    setCategory(kind);
    if (kind === "Kehadiran") {
      setMessage(`Yth. ${parent}, kami informasikan ${selected.name} belum tercatat hadir pada ${longDate(TODAY)}. Mohon konfirmasi ke wali kelas. Terima kasih.`);
    } else if (kind === "Nilai") {
      const gs = data.grades.filter((g) => g.studentId === selected.id);
      const low = gs.filter((g) => ((g.assignment + g.midterm + g.final) / 3) < 75).map((g) => g.subject);
      setMessage(
        `Yth. ${parent}, nilai ${low.length ? low.join(", ") : "beberapa mata pelajaran"} ${selected.name} masih di bawah KKM 75. Sekolah mengundang ananda untuk remedial.`,
      );
    } else {
      setMessage(`Yth. ${parent}, ada informasi penting dari SMPN 0 Blitar untuk ${selected.name}. Mohon menghubungi wali kelas. Terima kasih.`);
    }
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) return notify("Pilih siswa penerima.", "error");
    if (!message.trim()) return notify("Tulis isi pesan dulu.", "error");
    save("parentNotices", {
      id: uid("pn"),
      studentId,
      date: TODAY,
      channel,
      category,
      message: message.trim(),
      status: "Terkirim",
    });
    notify(`Pesan ${channel} terkirim ke orang tua ${selected?.name ?? "siswa"}.`);
    setMessage("");
  };

  const sendToday = async () => {
    if (todayAbsent.length === 0) return notify("Semua siswa hadir hari ini.", "info");
    if (!(await confirmDialog({ title: "Kirim pesan kehadiran?", message: `Pesan akan dikirim ke orang tua ${todayAbsent.length} siswa yang tidak hadir hari ini.`, confirmLabel: "Kirim" }))) return;
    todayAbsent.forEach((s) => {
      save("parentNotices", {
        id: uid("pn"),
        studentId: s.id,
        date: TODAY,
        channel: "WhatsApp",
        category: "Kehadiran",
        message: `Yth. ${s.parentName || "Bapak/Ibu"}, kami informasikan ${s.name} tidak hadir pada ${longDate(TODAY)}. Mohon konfirmasi ke wali kelas. Terima kasih.`,
        status: "Terkirim",
      });
    });
    notify(`${todayAbsent.length} notifikasi kehadiran terkirim.`);
  };

  const unreadParents = new Set(notices.map((n) => n.studentId)).size;

  const exportNotices = () => {
    const studentById = new Map(data.students.map((s) => [s.id, s]));
    const classById = new Map(data.classes.map((c) => [c.id, c.name]));
    const rows = data.parentNotices.map((n) => {
      const s = studentById.get(n.studentId);
      return {
        Tanggal: n.date, Siswa: s?.name ?? "", NIS: s?.nis ?? "",
        Kelas: s ? (classById.get(s.classId) ?? "") : "", Kategori: n.category,
        Kanal: n.channel, Pesan: n.message, Status: n.status,
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Notifikasi");
    XLSX.writeFile(wb, "notifikasi-orang-tua.xlsx");
    notify("Data notifikasi diekspor ke XLSX.", "info");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Layanan E-Sekolah"
        title="Notifikasi Orang Tua"
        description="Kirim kabar kehadiran, nilai, dan tagihan langsung ke orang tua. Pesan tersimpan sebagai riwayat."
        action={<><Badge tone="gold"><BellRing size={13} /> {longDate(TODAY)}</Badge><Button variant="ghost" onClick={exportNotices}><Download size={15} /> Ekspor</Button></>}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Pesan Terkirim", v: String(notices.length), i: Send, tone: "text-slate-50" },
          { l: "Orang Tua Dihubungi", v: String(unreadParents), i: Users2, tone: "text-emerald-600" },
          { l: "Tidak Hadir Hari Ini", v: String(todayAbsent.length), i: CalendarX2, tone: "text-rose-600" },
          { l: "Kanal Aktif", v: "WhatsApp", i: Smartphone, tone: "text-sky-600" },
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
          <Tabs value={view} onChange={setView} tabs={[{ key: "kirim", label: "Kirim Pesan" }, { key: "riwayat", label: "Riwayat", count: notices.length }]} />
          {view === "kirim" ? (
            <Button variant="outline" onClick={sendToday} className="lg:ml-auto">
              <Sparkles size={15} /> Kirim ke {todayAbsent.length} siswa tidak hadir
            </Button>
          ) : (
            <>
              <SearchInput value={q} onChange={setQ} placeholder="Cari siswa atau isi pesan…" className="w-full lg:w-64 lg:ml-auto" />
              <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="input lg:w-44">
                <option value="all">Semua kategori</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </>
          )}
        </div>
      </Card>

      {view === "kirim" ? (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
          <Card className="p-5">
            <form onSubmit={send} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Siswa">
                  <SearchSelect value={studentId} onChange={setStudentId} options={options} placeholder="Pilih siswa" searchPlaceholder="Cari nama atau NIS…" />
                </Field>
                <Field label="Kategori">
                  <select className="input" value={category} onChange={(e) => setCategory(e.target.value as ParentNotice["category"])}>
                    {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
              </div>

              {selected && (
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-3">
                  <Avatar name={selected.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-slate-200 truncate">{selected.name}</p>
                    <p className="text-[11px] text-slate-500">{className.get(selected.classId)} · NIS {selected.nis}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-slate-500">Orang tua</p>
                    <p className="text-xs text-slate-200">{selected.parentName}</p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {categories.map((c) => {
                  const Icon = c === "Kehadiran" ? CalendarX2 : c === "Nilai" ? GraduationCap : c === "Tagihan" ? Wallet : c === "Tata Tertib" ? ShieldAlert : c === "Perpustakaan" ? BookOpen : Megaphone;
                  return (
                    <button key={c} type="button" onClick={() => fill(c)} className={`status-pill ${category === c ? "border-gold-500 bg-gold-500 text-white" : "border-white/10 text-slate-400 hover:bg-white/[0.05]"}`}>
                      <Icon size={12} /> Isi otomatis {c}
                    </button>
                  );
                })}
              </div>

              <Field label="Isi pesan">
                <textarea value={message} onChange={(e) => setMessage(e.target.value)} className="input min-h-[130px]" placeholder="Tulis pesan untuk orang tua…" />
              </Field>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {(["WhatsApp", "SMS", "Cetak"] as ParentNotice["channel"][]).map((c) => (
                    <button key={c} type="button" onClick={() => setChannel(c)} className={`status-pill ${channel === c ? "border-gold-500 bg-gold-500 text-white" : "border-white/10 text-slate-400 hover:bg-white/[0.05]"}`}>
                      {c === "Cetak" ? <Printer size={12} /> : <Smartphone size={12} />} {c}
                    </button>
                  ))}
                </div>
                <Button type="submit"><Send size={15} /> Kirim Pesan</Button>
              </div>
            </form>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-medium text-slate-100 inline-flex items-center gap-2"><MessageSquareText size={15} className="text-gold-400" /> Pratinjau</p>
            <div className="mt-3 rounded-2xl border border-white/10 bg-ink-950/40 p-3">
              <div className="rounded-xl rounded-tl-sm bg-white p-3 shadow-sm border border-white/10">
                <p className="text-[10px] text-emerald-600 font-medium">SMPN 0 Blitar · {channel}</p>
                <p className="text-xs text-slate-200 mt-1.5 whitespace-pre-wrap leading-relaxed">
                  {message || "Pilih siswa, lalu klik salah satu tombol isi otomatis. Pesan akan tampil di sini."}
                </p>
              </div>
              <p className="text-[10px] text-slate-500 mt-2">{selected ? `Ke: ${selected.parentName}` : "Belum ada penerima"}</p>
            </div>
            <div className="mt-4 space-y-2 text-[11px] text-slate-500">
              <p className="inline-flex items-start gap-1.5"><CheckCircle2 size={12} className="text-emerald-500 mt-0.5 shrink-0" /> Pesan tersimpan di riwayat dan bisa dikirim ulang.</p>
              <p className="inline-flex items-start gap-1.5"><CheckCircle2 size={12} className="text-emerald-500 mt-0.5 shrink-0" /> Isi otomatis memakai data presensi, nilai, dan tagihan terbaru.</p>
            </div>
          </Card>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-5 py-3.5 font-medium">Siswa</th>
                  <th className="px-4 py-3.5 font-medium">Kategori</th>
                  <th className="px-4 py-3.5 font-medium">Pesan</th>
                  <th className="px-4 py-3.5 font-medium">Tanggal</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((n) => {
                  const s = studentById.get(n.studentId);
                  return (
                    <tr key={n.id} className="table-row">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={s?.name ?? "?"} size="sm" />
                          <div className="min-w-0">
                            <p className="text-slate-200 truncate">{s?.name ?? "—"}</p>
                            <p className="text-[11px] text-slate-500">{s ? className.get(s.classId) : "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3"><Badge tone={categoryTone[n.category]}>{n.category}</Badge></td>
                      <td className="px-4 py-3">
                        <p className="text-xs text-slate-300 line-clamp-2 max-w-md">{n.message}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">{n.channel}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">{shortDate(n.date)}</td>
                      <td className="px-5 py-3"><Badge tone={n.status === "Terkirim" ? "green" : "amber"}>{n.status}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {shown.length === 0 && <EmptyState title="Belum ada riwayat" description="Kirim pesan pertama ke orang tua siswa." />}
          <div className="px-5 py-3 border-t border-white/[0.06]">
            <Progress value={notices.length ? (notices.filter((n) => n.status === "Terkirim").length / notices.length) * 100 : 0} tone="green" />
          </div>
        </Card>
      )}
    </div>
  );
}
