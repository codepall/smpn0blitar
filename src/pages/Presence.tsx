import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { confirmDialog } from "../lib/dialog";
import {
  ScanLine, CheckCircle2, Camera, CameraOff, Keyboard, IdCard, Printer, X,
  Sunrise, Sunset, Users2, Clock, UserCheck, CalendarDays, BellRing, Send, ScanFace, Download,
} from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, SearchInput, SearchSelect, Tabs, EmptyState, Progress, Avatar, Modal } from "../components/ui";
import { longDate } from "../lib/format";
import * as XLSX from "xlsx";
import { arrivalTime, dayOfDate, goHomeTime } from "../lib/bell";
import type { AttendanceStatus, PresenceSession, Student } from "../types";

const statuses: AttendanceStatus[] = ["Hadir", "Izin", "Sakit", "Alpa"];
type Shift = "Datang" | "Pulang";

const needsNote = (status?: AttendanceStatus) => status === "Izin" || status === "Sakit";

const statusStyle: Record<AttendanceStatus, { on: string; off: string }> = {
  Hadir: {
    on: "border-emerald-500 bg-emerald-500 text-white shadow-[0_6px_16px_-8px_rgba(16,185,129,0.9)]",
    off: "border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10",
  },
  Izin: {
    on: "border-sky-500 bg-sky-500 text-white shadow-[0_6px_16px_-8px_rgba(14,165,233,0.9)]",
    off: "border-sky-500/30 text-sky-600 hover:bg-sky-500/10",
  },
  Sakit: {
    on: "border-amber-500 bg-amber-500 text-white shadow-[0_6px_16px_-8px_rgba(245,158,11,0.9)]",
    off: "border-amber-500/30 text-amber-600 hover:bg-amber-500/10",
  },
  Alpa: {
    on: "border-rose-500 bg-rose-500 text-white shadow-[0_6px_16px_-8px_rgba(244,63,94,0.9)]",
    off: "border-rose-500/30 text-rose-600 hover:bg-rose-500/10",
  },
};

/** Pola QR kartu siswa, dibuat dari NIS. */
function QrPattern({ value, size = 132 }: { value: string; size?: number }) {
  const cells = useMemo(() => {
    let s = 7;
    for (const ch of value) s = (s * 31 + ch.charCodeAt(0)) % 1000003;
    return Array.from({ length: 441 }, (_, i) => {
      s = (s * 1103515245 + 12345) % 2147483648;
      const r = Math.floor(i / 21);
      const c = i % 21;
      const finder = (r < 7 && c < 7) || (r < 7 && c > 13) || (r > 13 && c < 7);
      return finder || s % 100 < 46;
    });
  }, [value]);
  return (
    <div
      className="grid gap-[1px] rounded-lg bg-white p-2 border border-black/10 shrink-0"
      style={{ width: size, height: size, gridTemplateColumns: "repeat(21, 1fr)", gridTemplateRows: "repeat(21, 1fr)" }}
      aria-label={`Kode kartu ${value}`}
    >
      {cells.map((on, i) => (
        <div key={i} className={on ? "bg-[#1B2741]" : "bg-white"} />
      ))}
    </div>
  );
}

export default function Presence() {
  const { data, save, notify } = useStore();
  const [view, setView] = useState<"presensi" | "rekap">("presensi");
  const [classId, setClassId] = useState(data.classes[0]?.id ?? "");
  const [q, setQ] = useState("");
  const [clock, setClock] = useState(() => new Date());
  const [scan, setScan] = useState("");
  const [camOpen, setCamOpen] = useState(false);
  const [camMsg, setCamMsg] = useState("");
  const [lastScan, setLastScan] = useState("");
  const [cardStudentId, setCardStudentId] = useState("");

  const videoRef = useRef<HTMLVideoElement>(null);
  const scanRef = useRef<(code: string) => boolean>(() => false);
  const lastCode = useRef({ code: "", at: 0 });

  // Tanggal dan shift mengikuti jam perangkat. Scan berangkat dibuka pukul 06.00.
  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Waktu sekolah memakai zona Asia/Jakarta, bukan zona perangkat.
  const TODAY = clock.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(clock),
  );
  const today = dayOfDate(TODAY) ?? "Jumat";
  const homeTime = goHomeTime(today);
  const minute = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", minute: "2-digit" }).format(clock),
  );
  const homeMinutes = (() => {
    const [h, m] = homeTime.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  })();
  const nowMinutes = hour * 60 + minute;
  const gate: Shift = nowMinutes < homeMinutes ? "Datang" : "Pulang";
  const gateOpen = hour >= 6;
  const className = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);

  const classOptions = useMemo(
    () => data.classes.map((c) => ({ value: c.id, label: c.name, meta: c.room })),
    [data.classes],
  );

  const roster = useMemo(
    () => data.students.filter((s) => s.classId === classId && s.status === "Aktif"),
    [data.students, classId],
  );
  const homeroom = data.classes.find((c) => c.id === classId)?.homeroomId ?? data.teachers[0]?.id ?? "";

  const sessions = useMemo(() => {
    const map = new Map<Shift, PresenceSession>();
    data.presenceSessions.forEach((s) => {
      if (s.date !== TODAY || s.classId !== classId) return;
      const shift: Shift = s.shift ?? (s.subject.toLowerCase().includes("pulang") ? "Pulang" : "Datang");
      if (!map.has(shift)) map.set(shift, s);
    });
    return map;
  }, [data.presenceSessions, classId, TODAY]);

  const gateEntries = useMemo(() => {
    const map = new Map<Shift, Map<string, (typeof data.presenceEntries)[number]>>();
    (["Datang", "Pulang"] as Shift[]).forEach((shift) => {
      const session = sessions.get(shift);
      const items = new Map<string, (typeof data.presenceEntries)[number]>();
      if (session) {
        data.presenceEntries
          .filter((e) => e.sessionId === session.id)
          .forEach((e) => items.set(e.studentId, e));
      }
      map.set(shift, items);
    });
    return map;
  }, [data.presenceEntries, sessions]);

  const arrivalFor = (studentId: string) => gateEntries.get("Datang")?.get(studentId);
  const departureFor = (studentId: string) => gateEntries.get("Pulang")?.get(studentId);

  const arrived = roster.filter((s) => arrivalFor(s.id)).length;
  const departed = roster.filter((s) => departureFor(s.id)).length;

  const filteredRoster = useMemo(() => {
    const t = q.trim().toLowerCase();
    return roster.filter((s) => !t || s.name.toLowerCase().includes(t) || s.nis.includes(t));
  }, [roster, q]);

  const cardStudent = roster.find((s) => s.id === cardStudentId) ?? null;
  const notArrived = roster.filter((s) => !arrivalFor(s.id));

  const now = () =>
    new Date().toLocaleTimeString("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
    });

  const ensureSession = (shift: Shift) => {
    const existing = sessions.get(shift);
    if (existing) return existing;
    const session: PresenceSession = {
      id: `ps-${classId}-${TODAY}-${shift}`,
      classId,
      subject: `Presensi ${shift}`,
      teacherId: homeroom,
      date: TODAY,
      start: shift === "Datang" ? arrivalTime : homeTime,
      end: shift === "Datang" ? "07:00" : homeTime,
      token: "",
      open: true,
      shift,
    };
    save("presenceSessions", session);
    return session;
  };

  const mark = (
    student: Student,
    shift: Shift,
    status: AttendanceStatus = "Hadir",
    method: "QR" | "Manual" = "Manual",
  ) => {
    const session = ensureSession(shift);
    const existing = data.presenceEntries.find(
      (e) => e.sessionId === session.id && e.studentId === student.id,
    );
    save("presenceEntries", {
      id: existing?.id ?? uid("pe"),
      sessionId: session.id,
      studentId: student.id,
      time: now(),
      method,
      status,
      note: needsNote(status) ? existing?.note ?? "" : "",
    });
    if (shift === "Datang") {
      const day = data.attendance.find((a) => a.studentId === student.id && a.date === TODAY);
      save("attendance", {
        id: day?.id ?? `${student.id}-${TODAY}`,
        studentId: student.id,
        date: TODAY,
        status,
        note: needsNote(status) ? day?.note ?? "" : "",
      });
    }
  };

  const setNote = (studentId: string, note: string) => {
    const entry = arrivalFor(studentId);
    if (!entry) return;
    save("presenceEntries", { ...entry, note });
  };

  /** Kamera memindai kartu siswa. Dua gerbang: datang dan pulang. */
  const registerCode = (raw: string, shift: Shift = gate) => {
    const key = raw.trim().replace(/^SMPN2-/i, "").replace(/\s+/g, "").toLowerCase();
    if (!key) return false;
    const student =
      roster.find((s) => s.nis.toLowerCase() === key) ??
      roster.find((s) => s.name.toLowerCase().includes(key));
    if (!student) {
      const other = data.students.find((s) => s.nis.toLowerCase() === key);
      notify(other ? `${other.name} bukan siswa kelas ini.` : `Kartu "${raw}" tidak dikenali.`, "error");
      return false;
    }
    mark(student, shift, "Hadir", "QR");
    setLastScan(`${student.name} · ${shift} ${now()}`);
    notify(`${student.name} tercatat ${shift.toLowerCase()}.`);
    return true;
  };

  useEffect(() => {
    scanRef.current = registerCode;
  });

  useEffect(() => {
    if (!camOpen) return;
    let cancelled = false;
    let timer: number | undefined;
    let stream: MediaStream | null = null;
    let busy = false;
    let detector: any = null;

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        const Detector = (window as any).BarcodeDetector;
        if (!Detector) {
          setCamMsg("Browser ini belum bisa memindai otomatis. Ketik NIS pada kolom manual.");
          return;
        }
        detector = new Detector({ formats: ["qr_code", "code_128", "ean_13"] });
        timer = window.setInterval(async () => {
          if (cancelled || busy || !videoRef.current) return;
          busy = true;
          try {
            const found = await detector.detect(videoRef.current);
            const code = found?.[0]?.rawValue?.trim();
            if (code) {
              const last = lastCode.current;
              if (code === last.code && Date.now() - last.at < 3000) return;
              lastCode.current = { code, at: Date.now() };
              scanRef.current(code);
            }
          } catch {
            /* frame belum siap */
          } finally {
            busy = false;
          }
        }, 400);
      } catch {
        setCamMsg("Kamera tidak bisa dibuka. Izinkan akses kamera di browser, lalu coba lagi.");
      }
    };
    start();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camOpen]);

  const openCamera = (shift: Shift) => {
    if (!gateOpen) return notify("Scan dibuka mulai pukul 06.00.", "error");
    setCamMsg("");
    setLastScan("");
    lastCode.current = { code: "", at: 0 };
    setCamOpen(true);
  };

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scan.trim()) return;
    if (registerCode(scan)) setScan("");
  };

  /** Satu tombol untuk shift yang sedang berlaku. */
  const markAll = async (shift: Shift) => {
    const pending = roster.filter((s) => (shift === "Datang" ? !arrivalFor(s.id) : !departureFor(s.id)));
    if (pending.length === 0) return notify(`Semua siswa sudah scan ${shift.toLowerCase()}.`, "info");
    if (
      !(await confirmDialog({
        title: "Tandai semua hadir?",
        message: `${pending.length} siswa akan ditandai hadir untuk scan ${shift.toLowerCase()}. Presensi hari ini ikut berubah.`,
        confirmLabel: "Tandai hadir",
      }))
    )
      return;
    pending.forEach((s) => mark(s, shift, "Hadir", "Manual"));
    notify(`${pending.length} siswa ditandai ${shift.toLowerCase()}.`);
  };

  const notifyParents = async () => {
    if (notArrived.length === 0) return notify("Semua siswa sudah scan datang.", "info");
    if (!(await confirmDialog({ title: "Kirim notifikasi?", message: `Notifikasi dikirim ke orang tua ${notArrived.length} siswa yang belum scan datang.`, confirmLabel: "Kirim" }))) return;
    notArrived.forEach((s) => {
      save("parentNotices", {
        id: uid("pn"),
        studentId: s.id,
        date: TODAY,
        channel: "WhatsApp",
        category: "Kehadiran",
        message: `Yth. ${s.parentName || "Bapak/Ibu"}, kami informasikan ${s.name} belum scan presensi datang pada ${longDate(TODAY)}. Mohon konfirmasi ke wali kelas. Terima kasih.`,
        status: "Terkirim",
      });
    });
    notify(`${notArrived.length} notifikasi kehadiran terkirim.`);
  };

  const exportPresence = () => {
    const studentById = new Map(data.students.map((s) => [s.id, s]));
    const classById = new Map(data.classes.map((c) => [c.id, c.name]));
    const sessionById = new Map(data.presenceSessions.map((s) => [s.id, s]));
    const rows = data.presenceEntries.map((e) => {
      const session = sessionById.get(e.sessionId);
      const s = studentById.get(e.studentId);
      return {
        Tanggal: session?.date ?? "", Kelas: session ? (classById.get(session.classId) ?? "") : "",
        Shift: session?.shift ?? "", Siswa: s?.name ?? "", NIS: s?.nis ?? "",
        Status: e.status, Jam: e.time, Metode: e.method, Keterangan: e.note,
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "E-Presensi");
    XLSX.writeFile(wb, "e-presensi.xlsx");
    notify("Data e-presensi diekspor ke XLSX.", "info");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Layanan E-Sekolah"
        title="E-Presensi"
        description="Satu menu scan untuk berangkat dan pulang. Sistem memilih shift otomatis dari jam perangkat. Scan berangkat dibuka mulai pukul 06.00."
        action={<><Badge tone="gold"><CalendarDays size={13} /> {longDate(TODAY)}</Badge><Button variant="ghost" onClick={exportPresence}><Download size={15} /> Ekspor</Button></>}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Sudah Datang", v: `${arrived}/${roster.length}`, i: Sunrise, tone: "text-emerald-600" },
          { l: "Belum Datang", v: String(roster.length - arrived), i: Users2, tone: "text-rose-600" },
          { l: "Sudah Pulang", v: `${departed}/${roster.length}`, i: Sunset, tone: "text-sky-600" },
          { l: "Kelas", v: className.get(classId) ?? "—", i: UserCheck, tone: "text-slate-50" },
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
          <Tabs value={view} onChange={setView} tabs={[{ key: "presensi", label: "Presensi" }, { key: "rekap", label: "Rekap" }]} />
          <SearchSelect
            value={classId}
            onChange={setClassId}
            options={classOptions}
            placeholder="Pilih kelas"
            searchPlaceholder="Cari kelas…"
            className="lg:w-44"
          />
          <SearchInput value={q} onChange={setQ} placeholder="Cari siswa…" className="w-full lg:w-56 lg:ml-auto" />
          <Button variant="ghost" onClick={() => setCardStudentId(roster[0]?.id ?? "")} disabled={roster.length === 0}>
            <IdCard size={15} /> Kartu siswa
          </Button>
        </div>
      </Card>

      <Card className="mb-5 border border-emerald-500/25 bg-emerald-500/[0.04] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white">
              {gate === "Datang" ? <Sunrise size={20} className="text-emerald-700" /> : <Sunset size={20} className="text-sky-700" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-slate-100">Scan Kehadiran</p>
                <Badge tone={gate === "Datang" ? "green" : "blue"}>Otomatis: {gate}</Badge>
                <Badge tone="slate"><Clock size={11} /> {clock.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} WIB</Badge>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {gate === "Datang"
                  ? `Siswa tiba di sekolah. Jam masuk ${arrivalTime}.`
                  : `Siswa meninggalkan sekolah. Jam pulang ${homeTime}.`}{" "}
                Menu berganti sendiri setelah jam pulang sekolah ({homeTime}).
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-400">
                <CheckCircle2 size={13} className="text-emerald-500" />
                {gate === "Datang" ? `${arrived} dari ${roster.length} siswa sudah scan datang` : `${departed} dari ${roster.length} siswa sudah scan pulang`}
              </p>
              <div className="mt-2 max-w-xl">
                <Progress value={roster.length ? ((gate === "Datang" ? arrived : departed) / roster.length) * 100 : 0} tone={gate === "Datang" ? "green" : "gold"} />
              </div>
            </div>
          </div>
          <div className="w-full shrink-0 space-y-2 lg:w-72">
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => openCamera(gate)} disabled={!gateOpen}><Camera size={15} /> Buka kamera</Button>
              <Button variant="ghost" onClick={() => markAll(gate)} className="px-2 text-xs" disabled={!gateOpen}>
                <UserCheck size={14} /> Hadir semua
              </Button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!gateOpen) return notify("Scan dibuka mulai pukul 06.00.", "error");
                if (!scan.trim()) return;
                if (registerCode(scan, gate)) setScan("");
              }}
              className="flex gap-2"
            >
              <div className="relative min-w-0 flex-1">
                <Keyboard size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  value={scan}
                  onChange={(e) => setScan(e.target.value)}
                  placeholder="Ketik NIS manual"
                  className="input py-2 pl-8 text-xs"
                  inputMode="numeric"
                />
              </div>
              <Button type="submit" variant="ghost" className="shrink-0 px-3 py-2 text-xs">Catat</Button>
            </form>
            {!gateOpen && (
              <p className="inline-flex items-center gap-1.5 text-[11px] text-amber-600">
                <ScanFace size={13} /> Scan dibuka pukul 06.00 sampai selesai sekolah.
              </p>
            )}
          </div>
        </div>
      </Card>

      {view === "presensi" ? (
        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-slate-100">Daftar Hadir — {className.get(classId)}</p>
              <p className="text-[11px] text-slate-500">Warna tombol menunjukkan status. Klik status untuk mengubah presensi datang.</p>
            </div>
            <span className="text-[11px] text-slate-500">{filteredRoster.length} siswa</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[880px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-4 py-3.5 font-medium">Siswa</th>
                  <th className="px-3 py-3.5 font-medium">Status Datang</th>
                  <th className="px-3 py-3.5 font-medium text-center">Jam Datang</th>
                  <th className="px-4 py-3.5 font-medium text-center">Jam Pulang</th>
                </tr>
              </thead>
              <tbody>
                {filteredRoster.map((s) => {
                  const arrival = arrivalFor(s.id);
                  const departure = departureFor(s.id);
                  return (
                    <Fragment key={s.id}>
                      <tr className="table-row">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-3">
                            <Avatar name={s.name} size="sm" />
                            <div className="min-w-0">
                              <p className="text-slate-200 truncate">{s.name}</p>
                              <p className="text-[11px] text-slate-500">{s.nis}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-nowrap gap-1">
                            {statuses.map((st) => {
                              const active = arrival?.status === st;
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => mark(s, "Datang", st)}
                                  className={`status-pill ${active ? statusStyle[st].on : statusStyle[st].off}`}
                                  aria-pressed={active}
                                >
                                  {active && <CheckCircle2 size={12} />} {st}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          {arrival ? (
                            <span className="text-[11px] text-slate-400 inline-flex items-center gap-1.5">
                              {arrival.method === "QR" ? <ScanLine size={12} /> : <UserCheck size={12} />}
                              {arrival.time}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-500">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          {departure ? (
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-medium text-sky-700">
                              <Sunset size={12} /> {departure.time}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => mark(s, "Pulang", "Hadir")}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/25 px-2.5 py-1.5 text-[11px] text-sky-700 hover:bg-sky-500/10"
                            >
                              <Sunset size={12} /> Catat Pulang
                            </button>
                          )}
                        </td>
                      </tr>
                      {needsNote(arrival?.status) && (
                        <tr className="border-b border-white/[0.06]">
                          <td colSpan={4} className="px-4 pb-2.5 pt-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="shrink-0 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                                Keterangan {arrival?.status}
                              </span>
                              <input
                                value={arrival?.note ?? ""}
                                onChange={(e) => setNote(s.id, e.target.value)}
                                placeholder={arrival?.status === "Sakit" ? "Contoh: demam, surat dokter" : "Contoh: acara keluarga"}
                                className="input min-w-[180px] flex-1 py-1.5 text-xs"
                              />
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredRoster.length === 0 && <EmptyState title="Siswa tidak ditemukan" description="Ubah kata kunci pencarian." />}
        </Card>
      ) : (
        <Card className="overflow-hidden animate-fadeUp">
          <div className="px-5 py-4 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-100">Rekap Hari Ini — {className.get(classId)}</p>
              <p className="text-[11px] text-slate-500">Datang {arrived} siswa · Pulang {departed} siswa · {roster.length} siswa aktif.</p>
            </div>
            <Button variant="outline" onClick={notifyParents}><BellRing size={15} /> Notifikasi {notArrived.length} belum scan</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-5 py-3.5 font-medium">Siswa</th>
                  <th className="px-4 py-3.5 font-medium">Status Datang</th>
                  <th className="px-4 py-3.5 font-medium text-center">Datang</th>
                  <th className="px-4 py-3.5 font-medium text-center">Pulang</th>
                  <th className="px-5 py-3.5 font-medium">Kelengkapan</th>
                </tr>
              </thead>
              <tbody>
                {filteredRoster.map((s) => {
                  const arrival = arrivalFor(s.id);
                  const departure = departureFor(s.id);
                  const complete = !!arrival && !!departure;
                  return (
                    <tr key={s.id} className="table-row">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={s.name} size="sm" />
                          <div>
                            <p className="text-slate-200">{s.name}</p>
                            <p className="text-[11px] text-slate-500">{s.nis}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={arrival?.status === "Hadir" ? "green" : arrival?.status === "Izin" ? "blue" : arrival?.status === "Sakit" ? "amber" : arrival ? "red" : "slate"}>
                          {arrival?.status ?? "Belum scan"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-center text-xs text-slate-400">{arrival?.time ?? "—"}</td>
                      <td className="px-4 py-3 text-center text-xs text-slate-400">{departure?.time ?? "—"}</td>
                      <td className="px-5 py-3">
                        <span className={`text-[11px] ${complete ? "text-emerald-600" : arrival ? "text-amber-600" : "text-rose-600"}`}>
                          {complete ? "Lengkap" : arrival ? "Belum pulang" : "Belum datang"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredRoster.length === 0 && <EmptyState title="Belum ada data" description="Pilih kelas lain atau ubah pencarian." />}
        </Card>
      )}

      <Card className="mt-5 p-5 flex items-start gap-3">
        <div className="h-9 w-9 rounded-lg bg-white/[0.04] border border-white/10 grid place-items-center shrink-0"><Send size={15} className="text-slate-400" /></div>
        <div>
          <p className="text-sm text-slate-200 flex items-center gap-2"><CheckCircle2 size={13} className="text-emerald-600" /> Cukup dua scan setiap hari</p>
          <p className="text-xs text-slate-500 mt-0.5">Scan datang mencatat kehadiran harian. Scan pulang mencatat waktu siswa meninggalkan sekolah. Presensi per mata pelajaran tidak lagi dipakai di sini.</p>
        </div>
      </Card>

      <Modal open={camOpen} onClose={() => setCamOpen(false)} title={`Pindai Kartu — ${gate}`} subtitle={className.get(classId)}>
        <div className="space-y-3">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/10 bg-ink-950/90">
            <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="h-40 w-40 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.28)]" />
            </div>
            {camMsg && (
              <div className="absolute inset-0 grid place-items-center bg-ink-950/85 p-6 text-center">
                <div>
                  <CameraOff size={22} className="mx-auto text-rose-500" />
                  <p className="text-xs text-slate-300 mt-2 max-w-[260px]">{camMsg}</p>
                </div>
              </div>
            )}
          </div>
          {lastScan && (
            <p className="text-xs text-emerald-700 text-center inline-flex w-full items-center justify-center gap-1.5">
              <CheckCircle2 size={13} /> Terakhir: {lastScan}
            </p>
          )}
          <p className="text-[11px] text-slate-500 text-center">Arahkan QR kartu ke dalam kotak. Kamera tetap terbuka agar banyak siswa bisa scan berurutan.</p>
          <form onSubmit={(e) => { e.preventDefault(); if (registerCode(scan)) setScan(""); }} className="flex gap-2">
            <input value={scan} onChange={(e) => setScan(e.target.value)} placeholder="Atau ketik NIS di sini" className="input flex-1" />
            <Button type="submit" className="shrink-0 px-3">Catat</Button>
          </form>
          <div className="flex justify-end">
            <Button variant="ghost" onClick={() => setCamOpen(false)}><X size={15} /> Selesai</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!cardStudent} onClose={() => setCardStudentId("")} title="Kartu Siswa" subtitle="Cetak dan bagikan. Kartu ini yang dipindai guru lewat kamera.">
        {cardStudent && (
          <div className="space-y-4">
            <SearchSelect
              value={cardStudentId}
              onChange={setCardStudentId}
              options={roster.map((s) => ({ value: s.id, label: s.name, meta: s.nis }))}
              placeholder="Pilih siswa"
              searchPlaceholder="Cari nama atau NIS…"
            />
            <div className="print-card rounded-2xl border border-gold-500/30 bg-gradient-to-br from-white to-gold-500/[0.06] p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 grid place-items-center">
                    <span className="font-display text-sm text-white font-bold">S2</span>
                  </div>
                  <div className="leading-tight">
                    <p className="font-display text-sm text-slate-50">SMPN 0 Blitar</p>
                    <p className="text-[10px] text-slate-500">Kartu Siswa</p>
                  </div>
                </div>
                <span className="text-[10px] uppercase tracking-[0.16em] text-gold-400">{data.profile.academicYear}</span>
              </div>
              <div className="mt-4 flex items-center gap-4">
                <QrPattern value={`SMPN2-${cardStudent.nis}`} />
                <div className="min-w-0">
                  <p className="font-display text-lg text-slate-50 leading-tight">{cardStudent.name}</p>
                  <p className="text-xs text-slate-500 mt-1">NIS {cardStudent.nis}</p>
                  <p className="text-xs text-slate-500">{className.get(cardStudent.classId)}</p>
                  <p className="text-[10px] text-slate-500 mt-3 break-all">SMPN2-{cardStudent.nis}</p>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => setCardStudentId("")}><X size={15} /> Tutup</Button>
              <Button onClick={() => window.print()}><Printer size={15} /> Cetak kartu</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
