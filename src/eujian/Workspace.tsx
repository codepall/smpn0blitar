import { useMemo, useRef, useState } from "react";
import {
  Archive, ArrowRight, Bell, BookOpen, CheckCircle2, ChevronDown, ChevronRight, ClipboardCheck,
  ClipboardList, Download, Eye, ExternalLink, FileText, GraduationCap, Layers, LayoutDashboard,
  ListChecks, LogOut, Mail, Menu, Monitor, Package as PackageIcon, Pencil, Plus, Printer,
  School, Search, Settings, ShieldCheck, Trash2, Trophy, Upload, Users,
} from "lucide-react";
import * as XLSX from "xlsx";
import type {
  AppData, BankQuestion, Exam, ExamQuestion, QuestionPackage, QuestionType, Student, UserAccount,
} from "../types";
import { confirmDialog } from "../lib/dialog";
import { longDate } from "../lib/format";
import { examResultBlocked, examStatusBySchedule, examStatusNow } from "../lib/examTime";
import { formatJakartaDateTime, gradeAnswers } from "../lib/examResult";
import { downloadQuestionTemplate, parseQuestionExcel } from "../lib/questionTemplate";
import { importStudentWorkbook } from "../lib/studentImport";
import { Card, Dialog, IconBox } from "./kit";

type Page =
  | "dashboard" | "bank" | "rooms" | "jadwal" | "scores"
  | "students" | "teachers" | "classes" | "alumni" | "flow" | "gform";

const newId = (prefix: string) =>
  `${prefix}${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;

const money = (n: number) => n.toLocaleString("id-ID");

export default function Workspace({
  data, persist, user, role, logout,
}: {
  data: AppData;
  persist: (d: AppData) => void;
  user: UserAccount;
  role: "admin" | "guru";
  logout: () => void;
}) {
  const [page, setPage] = useState<Page>("dashboard");
  const [cbtOpen, setCbtOpen] = useState(true);
  const [sideOpen, setSideOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const teacher = data.teachers.find((t) => t.name === user.name || t.email === user.email);

  const go = (next: Page) => {
    setPage(next);
    setSideOpen(false);
  };

  const adminMenu: { key: Page; label: string; icon: typeof LayoutDashboard }[] = [
    { key: "flow", label: "Alur Aplikasi", icon: ListChecks },
    { key: "bank", label: "E-Learning", icon: BookOpen },
    { key: "classes", label: "Kelas / Jurusan", icon: School },
    { key: "teachers", label: "Guru", icon: GraduationCap },
    { key: "students", label: "Siswa", icon: Users },
    { key: "alumni", label: "Alumni", icon: Archive },
  ];
  const teacherMenu: { key: Page; label: string; icon: typeof LayoutDashboard }[] = [
    { key: "students", label: "Siswa", icon: Users },
    { key: "bank", label: "E-Learning", icon: BookOpen },
    { key: "alumni", label: "Alumni", icon: Archive },
  ];

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="relative">
        <div className="h-20 bg-gradient-to-r from-[#7378E0] to-[#464CB9]" />
        <div className="px-4 pb-3">
          <div className="-mt-8 grid h-16 w-16 place-items-center rounded-full border-4 border-white bg-[#EFF0FD] text-lg font-bold text-[#5B60D6]">
            {user.name.slice(0, 2).toUpperCase()}
          </div>
          <p className="mt-2 truncate text-sm font-bold text-[#171A2B]">{user.name}</p>
          <p className="text-[11px] font-medium text-[#5B60D6]">{role === "admin" ? "Admin" : "Guru"}</p>
          <p className="mt-0.5 text-[10px] text-[#878D9E]">Expired 31 Desember 2026</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <button
          onClick={() => go("dashboard")}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${page === "dashboard" ? "bg-[#EFF0FD] text-[#5B60D6]" : "text-[#4A5163] hover:bg-[#F4F5FB]"}`}
        >
          <LayoutDashboard size={16} /> Dashboard
        </button>

        <p className="mb-1.5 mt-4 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9AA0AF]">
          {role === "admin" ? "Master Data" : "Guru Menu"}
        </p>
        <div className="space-y-0.5">
          {(role === "admin" ? adminMenu : teacherMenu).map((item) => (
            <button
              key={item.key}
              onClick={() => go(item.key)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] ${page === item.key ? "bg-[#EFF0FD] font-medium text-[#5B60D6]" : "text-[#4A5163] hover:bg-[#F4F5FB]"}`}
            >
              <item.icon size={15} /> {item.label}
              <ChevronRight size={12} className="ml-auto text-[#C7CCD7]" />
            </button>
          ))}

          <div>
            <button
              onClick={() => setCbtOpen(!cbtOpen)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] ${["bank", "rooms", "jadwal", "scores"].includes(page) ? "font-medium text-[#5B60D6]" : "text-[#4A5163]"} hover:bg-[#F4F5FB]`}
            >
              <FileText size={15} /> Ujian CBT
              <ChevronDown size={13} className={`ml-auto text-[#C7CCD7] transition ${cbtOpen ? "rotate-180" : ""}`} />
            </button>
            {cbtOpen && (
              <div className="ml-4 mt-1 space-y-0.5 border-l border-[#E2E5EE] pl-2">
                {([
                  ["bank", "Bank Soal"], ["rooms", "Ruang Ujian"], ["jadwal", "Jadwal Ujian"], ["scores", "Nilai Siswa"],
                ] as [Page, string][]).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => go(key)}
                    className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] ${page === key ? "bg-[#EFF0FD] font-medium text-[#5B60D6]" : "text-[#6B7280] hover:bg-[#F4F5FB]"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button onClick={() => go("gform")} className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] ${page === "gform" ? "bg-[#EFF0FD] font-medium text-[#5B60D6]" : "text-[#4A5163] hover:bg-[#F4F5FB]"}`}>
            <ClipboardList size={15} /> Ujian G-Form
          </button>
          <a href="/publik.html" target="_blank" rel="noreferrer" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-[#4A5163] hover:bg-[#F4F5FB]">
            <ExternalLink size={15} /> Website Sekolah
          </a>
        </div>
      </nav>

      <div className="border-t border-[#EEF0F6] p-3">
        <button onClick={logout} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-[#BE123C] hover:bg-[#FDECEF]">
          <LogOut size={15} /> Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F5FB] text-[#171A2B]">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-[#E2E5EE] bg-white px-4 md:px-6">
        <button onClick={() => setSideOpen(true)} className="rounded-lg border border-[#E2E5EE] p-2 text-[#4A5163] lg:hidden" aria-label="Menu">
          <Menu size={17} />
        </button>
        <p className="text-sm font-bold">{role === "admin" ? "Admin" : "Guru"}</p>
        <button onClick={() => setSettingsOpen(true)} className="ml-auto rounded-lg border border-[#E2E5EE] p-2 text-[#6B7280] hover:bg-[#F4F5FB]" aria-label="Pengaturan">
          <Settings size={17} />
        </button>
      </header>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] border-r border-[#E2E5EE] bg-white lg:block">
        {sidebar}
      </aside>

      {sideOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-[#171A2B]/40" onClick={() => setSideOpen(false)} />
          <aside className="relative h-full w-[260px] overflow-y-auto border-r border-[#E2E5EE] bg-white">{sidebar}</aside>
        </div>
      )}

      <main className="px-4 py-5 md:px-6 lg:pl-[272px]">
        {page === "dashboard" && (role === "admin"
          ? <AdminDashboard data={data} go={go} />
          : <TeacherDashboard data={data} user={user} teacher={teacher} logout={logout} />)}
        {page === "bank" && <BankSoal data={data} persist={persist} author={user.name} />}
        {page === "rooms" && <ExamRooms data={data} persist={persist} />}
        {page === "jadwal" && <ExamSchedule data={data} />}
        {page === "scores" && <Scores data={data} persist={persist} onBack={() => go("dashboard")} />}
        {page === "students" && <StudentAccounts data={data} persist={persist} notify={setSettingsOpen} />}
        {page === "teachers" && <TeacherList data={data} />}
        {page === "classes" && <ClassList data={data} />}
        {page === "alumni" && <AlumniList data={data} />}
        {page === "flow" && <AppFlow data={data} />}
        {page === "gform" && <GFormPage />}
      </main>

      <Dialog open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Pengaturan Akun" subtitle={data.profile.name}>
        <div className="space-y-2 text-sm text-[#4A5163]">
          <p><span className="text-[#878D9E]">Nama:</span> {user.name}</p>
          <p><span className="text-[#878D9E]">Peran:</span> {role === "admin" ? "Admin" : "Guru"}</p>
          <p><span className="text-[#878D9E]">Tahun Pelajaran:</span> {data.profile.academicYear} · Semester {data.profile.semester}</p>
          <p><span className="text-[#878D9E]">Email:</span> {user.email || "—"}</p>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={() => setSettingsOpen(false)} className="rounded-lg border border-[#E2E5EE] px-3.5 py-2 text-sm text-[#4A5163]">Tutup</button>
          <button onClick={logout} className="rounded-lg bg-[#BE123C] px-3.5 py-2 text-sm font-semibold text-white">Keluar</button>
        </div>
      </Dialog>
    </div>
  );
}

/* ----------------------------- Dasbor admin ---------------------------- */

function AdminDashboard({ data, go }: { data: AppData; go: (p: Page) => void }) {
  const activeTeachers = data.teachers.filter((t) => t.status === "Aktif").length;
  const inactiveTeachers = data.teachers.length - activeTeachers;
  const activeStudents = data.students.filter((s) => s.status === "Aktif").length;
  const inactiveStudents = data.students.length - activeStudents;
  const subjects = new Set([
    ...data.teachers.map((t) => t.subject).filter(Boolean),
    ...data.schedule.map((s) => s.subject).filter(Boolean),
    ...data.questionPackages.map((p) => p.subject).filter(Boolean),
  ]);

  return (
    <div>
      <div className="flex flex-col gap-3 rounded-xl border border-[#D9DBF4] bg-white px-4 py-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-start gap-2.5">
          <IconBox><Bell /></IconBox>
          <div className="min-w-0">
            <p className="text-sm font-semibold">Pembaruan layanan E-Ujian</p>
            <p className="text-[11px] text-[#6B7280]">Jadwal, bank soal, dan nilai siswa dapat dikelola dari portal ini.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <a href="https://wa.me/6281234567890?text=Halo%20admin%20SMPN%200%20Blitar" target="_blank" rel="noreferrer" className="rounded-lg bg-[#5B60D6] px-3 py-2 text-xs font-semibold text-white">Ikuti Channel WA</a>
          <a href="mailto:admin@smpn0blitar.sch.id?subject=Feedback%20E-Ujian" className="rounded-lg border border-[#E2E5EE] px-3 py-2 text-xs font-semibold text-[#4A5163]">Berikan Feedback</a>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card className="relative p-5">
          <span className="absolute left-4 top-4 grid h-8 w-8 place-items-center rounded-lg bg-[#EFF0FD] text-[#5B60D6]"><Mail size={15} /></span>
          <p className="mt-6 text-center text-sm font-bold">Kirim Saran</p>
          <p className="mt-2 text-center text-xs text-[#6B7280]">
            <a className="font-semibold text-[#5B60D6] underline underline-offset-2" href="mailto:admin@smpn0blitar.sch.id?subject=Saran%20E-Ujian">kirim umpan balik</a>
          </p>
        </Card>

        {[
          { title: "Jumlah Data Guru", value: data.teachers.length, detail: `${activeTeachers} aktif · ${inactiveTeachers} tidak aktif`, page: "teachers" as Page },
          { title: "Jumlah Data Siswa", value: data.students.length, detail: `${activeStudents} aktif · ${inactiveStudents} tidak aktif`, page: "students" as Page },
          { title: "Jumlah Data Kelas", value: data.classes.length, detail: `${data.classes.filter((c) => c.level === "Kelas 9").length} kelas aktif tingkat 9`, page: "classes" as Page },
          { title: "Jumlah Data Mapel", value: subjects.size, detail: `${subjects.size} mapel aktif`, page: "bank" as Page },
        ].map((card) => (
          <Card key={card.title} className="relative p-5">
            <span className="absolute left-4 top-4 grid h-8 w-8 place-items-center rounded-lg bg-[#EFF0FD] text-[#5B60D6]"><Users size={15} /></span>
            <p className="mt-6 text-center text-sm font-bold">{card.title}</p>
            <button onClick={() => go(card.page)} className="mx-auto mt-2 grid h-16 w-16 place-items-center rounded-full border-4 border-[#E7E8FB] text-xl font-bold text-[#5B60D6]">
              {money(card.value)}
            </button>
            <p className="mt-2 text-center text-[11px] text-[#6B7280]">{card.detail}</p>
          </Card>
        ))}

        <Card className="relative p-5">
          <span className="absolute left-4 top-4 grid h-8 w-8 place-items-center rounded-lg bg-[#EFF0FD] text-[#5B60D6]"><Monitor size={15} /></span>
          <p className="mt-6 text-center text-sm font-bold">CBT Exam Browser</p>
          <p className="mt-2 text-center text-xs text-[#6B7280]">Aplikasi ujian yang aman.</p>
          <p className="mt-1 text-center text-xs">
            <a href="https://www.google.com/chrome/" target="_blank" rel="noreferrer" className="font-semibold text-[#5B60D6] underline underline-offset-2">Aktivasi</a>
          </p>
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold">Ujian mendatang</p>
            <p className="text-[11px] text-[#6B7280]">Jadwal terdekat dari data ujian sekolah.</p>
          </div>
          <button onClick={() => go("jadwal")} className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B60D6]">Lihat semua <ArrowRight size={13} /></button>
        </div>
        <div className="mt-3 space-y-2">
          {data.exams.filter((e) => !e.archived).slice(0, 3).map((e) => (
            <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#EEF0F6] px-3 py-2 text-xs">
              <span className="font-semibold">{e.title}</span>
              <span className="text-[#878D9E]">{longDate(e.date)} · {e.start}</span>
              <span className="ml-auto rounded-full bg-[#EFF0FD] px-2 py-0.5 font-medium text-[#5B60D6]">{examStatusNow(e)}</span>
            </div>
          ))}
          {data.exams.filter((e) => !e.archived).length === 0 && <p className="text-xs text-[#6B7280]">Belum ada ujian. Buat dari aplikasi pengelola.</p>}
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------ Dasbor guru ---------------------------- */

function TeacherDashboard({
  data, user, teacher, logout,
}: {
  data: AppData;
  user: UserAccount;
  teacher: AppData["teachers"][number] | undefined;
  logout: () => void;
}) {
  const myClassIds = new Set(
    data.schedule.filter((s) => s.teacherId === teacher?.id).map((s) => s.classId),
  );
  const myClasses = data.classes.filter((c) => myClassIds.has(c.id));
  const mySubjects = useMemo(() => {
    const fromSchedule = data.schedule.filter((s) => s.teacherId === teacher?.id).map((s) => s.subject);
    return [...new Set([teacher?.subject, ...fromSchedule].filter(Boolean) as string[])];
  }, [data.schedule, teacher]);

  return (
    <div>
      <Card className="relative p-5 md:p-6">
        <span className="absolute left-5 top-5 grid h-9 w-9 place-items-center rounded-lg bg-[#EFF0FD] text-[#5B60D6]"><Monitor size={17} /></span>
        <div className="ml-12 rounded-xl border border-[#D9DBF4] bg-[#F7F8FC] px-4 py-3">
          <p className="text-sm font-semibold">Informasi layanan</p>
          <p className="text-[11px] text-[#6B7280]">Ikuti saluran pembaruan E-Ujian sekolah.</p>
          <a href="https://wa.me/6281234567890?text=Gabung%20grup%20guru" target="_blank" rel="noreferrer" className="mt-2 inline-block rounded-lg bg-[#5B60D6] px-3 py-1.5 text-xs font-semibold text-white">Gabung Group</a>
        </div>
        <div className="mt-5">
          <p className="text-lg font-bold">Halo, {user.name}</p>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#6B7280]">
            Data kelas dan siswa dikelola administrator. Sampaikan saran atau permintaan fitur lewat menu feedback di aplikasi pengelola.
          </p>
          <p className="mt-1 text-xs">
            <a className="font-semibold text-[#5B60D6] underline underline-offset-2" href="mailto:admin@smpn0blitar.sch.id?subject=Saran%20Guru">berikan saran atau minta fitur</a>
          </p>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E2E5EE]">
            <p className="border-b border-[#EEF0F6] px-4 py-2.5 text-sm font-semibold">Kelas Saya</p>
            <div className="space-y-1.5 px-4 py-3 text-xs">
              {myClasses.map((c) => <p key={c.id}>{c.name} · {c.room}</p>)}
              {myClasses.length === 0 && <p className="text-[#6B7280]">Belum ada kelas di jadwal Anda.</p>}
            </div>
          </div>
          <div className="rounded-xl border border-[#E2E5EE]">
            <p className="border-b border-[#EEF0F6] px-4 py-2.5 text-sm font-semibold">Mapel Saya</p>
            <div className="space-y-1.5 px-4 py-3 text-xs">
              {mySubjects.map((s) => <p key={s}>{s}</p>)}
              {mySubjects.length === 0 && <p className="text-[#6B7280]">Belum ada mata pelajaran.</p>}
            </div>
          </div>
        </div>
        <button onClick={logout} className="mt-5 rounded-lg border border-[#E2E5EE] px-3 py-2 text-xs text-[#4A5163]">Keluar</button>
      </Card>
    </div>
  );
}

/* ------------------------------- Bank soal ----------------------------- */

function BankSoal({ data, persist, author }: { data: AppData; persist: (d: AppData) => void; author: string }) {
  const [subject, setSubject] = useState<string | null>(null);
  const [pkg, setPkg] = useState<QuestionPackage | null>(null);
  const [typeOpen, setTypeOpen] = useState(false);
  const [newType, setNewType] = useState<QuestionType>("Pilihan Ganda");
  const [draft, setDraft] = useState<BankQuestion | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const subjects = useMemo(() => {
    const counts = new Map<string, number>();
    data.questionPackages.forEach((p) => counts.set(p.subject, (counts.get(p.subject) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [data.questionPackages]);

  if (pkg) {
    const questions = data.bankQuestions.filter((q) => q.packageId === pkg.id);
    return (
      <div>
        <nav className="mb-1 flex flex-wrap items-center gap-1 text-[11px] text-[#878D9E]">
          <button onClick={() => { setPkg(null); setSubject(null); }} className="hover:text-[#5B60D6]">Bank Soal</button>
          <ChevronRight size={11} />
          <button onClick={() => setPkg(null)} className="hover:text-[#5B60D6]">{pkg.subject}</button>
          <ChevronRight size={11} />
          <span className="text-[#4A5163]">{pkg.name}</span>
        </nav>
        <h1 className="text-lg font-bold">Daftar Soal Ujian</h1>

        <div className="mt-3 rounded-xl border border-[#F8D9B0] bg-[#FFF9F0] px-4 py-3 text-[11px] leading-relaxed text-[#8A5A11]">
          Perubahan soal saat ujian berlangsung langsung berlaku untuk peserta yang belum mengumpulkan jawaban. Periksa kunci sebelum ujian dimulai.
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Daftar Soal Ujian</p>
            <p className="text-[11px] text-[#6B7280]">{questions.length} soal aktif · {pkg.level}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setTypeOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#5B60D6] px-3 py-2 text-xs font-semibold text-white"><Plus size={13} /> Tambah Soal</button>
            <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E5EE] px-3 py-2 text-xs font-semibold text-[#4A5163]"><Upload size={13} /> Import Soal</button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  const parsed = await parseQuestionExcel(file, author, pkg.scoringFormat ?? "Standar");
                  if (parsed.questions.length === 0) return;
                  persist({
                    ...data,
                    bankQuestions: [
                      ...parsed.questions.map((q) => ({ ...q, id: newId("bq"), packageId: pkg.id, subject: pkg.subject, level: pkg.level })),
                      ...data.bankQuestions,
                    ],
                  });
                } catch {
                  /* file tidak terbaca: tidak ada yang berubah */
                }
              }}
            />
            <button onClick={downloadQuestionTemplate} className="rounded-lg border border-[#E2E5EE] px-3 py-2 text-xs text-[#6B7280]">Template</button>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {questions.map((q, i) => (
            <Card key={q.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="rounded-full bg-[#EFF0FD] px-2 py-0.5 font-semibold text-[#5B60D6]">Soal {i + 1}</span>
                <span className="text-[#6B7280]">{q.type}</span>
                <span className="text-[#6B7280]">· {q.points} poin</span>
                <span className="text-[#0E9F6E]">Kunci: {q.answer || "—"}</span>
                <div className="ml-auto flex gap-1">
                  <button
                    onClick={() => setDraft({ ...q, options: q.options.length ? q.options : ["", "", "", ""] })}
                    className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#EFF0FD] hover:text-[#5B60D6]"
                    aria-label="Ubah soal"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={async () => {
                      if (!(await confirmDialog({ title: "Hapus soal ini?", message: "Soal dihapus dari paket dan tidak bisa dikembalikan.", tone: "danger", confirmLabel: "Hapus" }))) return;
                      persist({ ...data, bankQuestions: data.bankQuestions.filter((x) => x.id !== q.id) });
                    }}
                    className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FDECEF] hover:text-[#BE123C]"
                    aria-label="Hapus soal"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm">{q.text}</p>
              {q.options.length > 0 && (
                <div className="mt-1.5 grid gap-1 text-xs text-[#6B7280] sm:grid-cols-2">
                  {q.options.map((opt, oi) => <p key={oi}><b className="text-[#4A5163]">{"ABCDE"[oi]}.</b> {opt}</p>)}
                </div>
              )}
            </Card>
          ))}
          {questions.length === 0 && (
            <Card className="p-8 text-center text-xs text-[#6B7280]">Belum ada soal di paket ini. Tambahkan soal pertama.</Card>
          )}
        </div>

        <Dialog open={typeOpen} onClose={() => setTypeOpen(false)} title="Pilih Tipe Soal">
          <div className="space-y-2">
            {([
              ["Pilihan Ganda", "PILIHAN GANDA (1 Jawaban)"],
              ["Uraian", "Essay"],
              ["PG Kompleks", "PILIHAN GANDA (Multi Jawaban)"],
              ["Benar/Salah", "BENAR / SALAH"],
            ] as [QuestionType, string][]).map(([value, label]) => (
              <label key={value} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#E2E5EE] px-3 py-2.5 text-sm hover:bg-[#F7F8FC]">
                <input type="radio" name="qtype" checked={newType === value} onChange={() => setNewType(value)} className="accent-[#5B60D6]" />
                {label}
              </label>
            ))}
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#E2E5EE] px-3 py-2.5 text-sm hover:bg-[#F7F8FC]">
              <input type="radio" name="qtype" checked={newType === "Isian Singkat"} onChange={() => setNewType("Isian Singkat")} className="accent-[#5B60D6]" />
              ISIAN SINGKAT
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => setTypeOpen(false)} className="rounded-lg border border-[#E2E5EE] px-3.5 py-2 text-sm text-[#4A5163]">Cancel</button>
            <button
              onClick={() => {
                setDraft({
                  id: "", packageId: pkg.id, subject: pkg.subject, level: pkg.level, type: newType,
                  text: "", options: newType === "Pilihan Ganda" || newType === "PG Kompleks" ? ["", "", "", ""] : [],
                  answer: "", points: 10, difficulty: "Sedang", topic: pkg.name, author,
                });
                setTypeOpen(false);
              }}
              className="rounded-lg bg-[#5B60D6] px-4 py-2 text-sm font-semibold text-white"
            >
              Create
            </button>
          </div>
        </Dialog>

        {draft && (
          <QuestionEditor
            draft={draft}
            setDraft={setDraft}
            onClose={() => setDraft(null)}
            onSave={() => {
              if (!draft.text.trim()) return;
              const item = { ...draft, id: draft.id || newId("bq") };
              persist({
                ...data,
                bankQuestions: data.bankQuestions.some((x) => x.id === item.id)
                  ? data.bankQuestions.map((x) => (x.id === item.id ? item : x))
                  : [item, ...data.bankQuestions],
              });
              setDraft(null);
            }}
          />
        )}
      </div>
    );
  }

  if (subject) {
    const packages = data.questionPackages.filter((p) => p.subject === subject);
    return (
      <div>
        <button onClick={() => setSubject(null)} className="mb-2 inline-flex items-center gap-1 text-[11px] text-[#878D9E] hover:text-[#5B60D6]">
          <ChevronRight size={11} className="rotate-180" /> Semua mata pelajaran
        </button>
        <h1 className="text-lg font-bold">Paket Soal · {subject}</h1>
        <p className="text-xs text-[#6B7280]">Pilih paket untuk membuka daftar soal.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {packages.map((p) => {
            const count = data.bankQuestions.filter((q) => q.packageId === p.id).length;
            return (
              <Card key={p.id} className="p-4">
                <div className="flex items-start gap-3">
                  <IconBox><PackageIcon size={16} /></IconBox>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{p.name}</p>
                    <p className="text-[11px] text-[#6B7280]">{p.level} · {count} soal</p>
                    <p className="mt-1 text-[11px] text-[#878D9E]">{p.description}</p>
                  </div>
                </div>
                <button onClick={() => setPkg(p)} className="mt-3 w-full rounded-lg bg-[#EFF0FD] py-2 text-xs font-semibold text-[#5B60D6]">Kelola Soal</button>
              </Card>
            );
          })}
          {packages.length === 0 && <Card className="p-8 text-center text-xs text-[#6B7280]">Belum ada paket soal.</Card>}
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-lg font-bold">Bank Soal</h1>
      <p className="text-xs text-[#6B7280]">Pilih mata pelajaran untuk mengelola paket soal.</p>
      <Card className="mt-4 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#EEF0F6] text-[10px] uppercase tracking-[0.12em] text-[#878D9E]">
              <th className="px-4 py-3 font-medium">No.</th>
              <th className="px-4 py-3 font-medium">Nama Mata Pelajaran</th>
              <th className="px-4 py-3 text-center font-medium">Jumlah Paket Soal</th>
              <th className="px-4 py-3 text-center font-medium">Tindakan</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map(([name, count], i) => (
              <tr key={name} className="border-b border-[#F1F3F8] last:border-0">
                <td className="px-4 py-3 text-center text-[#6B7280]">{i + 1}</td>
                <td className="px-4 py-3 text-center font-medium">{name}</td>
                <td className="px-4 py-3 text-center">{count}</td>
                <td className="px-4 py-3 text-center">
                  <button onClick={() => setSubject(name)} className="rounded-lg bg-[#5B60D6] px-3 py-1.5 text-xs font-semibold text-white">Kelola Paket Soal</button>
                </td>
              </tr>
            ))}
            {subjects.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-xs text-[#6B7280]">Belum ada paket soal. Buat paket dari aplikasi pengelola.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function QuestionEditor({
  draft, setDraft, onClose, onSave,
}: {
  draft: BankQuestion;
  setDraft: (q: BankQuestion) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const withOptions = draft.type === "Pilihan Ganda" || draft.type === "PG Kompleks";
  const options = withOptions ? (draft.options.length >= 2 ? draft.options : ["", "", "", ""]) : [];
  return (
    <Dialog open onClose={onClose} title={draft.id ? "Ubah Soal" : "Tambah Soal"} subtitle={draft.type} wide>
      <div className="space-y-3">
        <label className="block text-xs font-medium text-[#4A5163]">
          Teks soal
          <textarea value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} className="mt-1 min-h-[90px] w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]" />
        </label>
        {withOptions && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#4A5163]">Pilihan jawaban</p>
            {options.map((opt, i) => (
              <div key={i} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (draft.type === "PG Kompleks") {
                      const cur = draft.answer.split("|").filter(Boolean);
                      const letter = "ABCDE"[i];
                      setDraft({ ...draft, answer: (cur.includes(letter) ? cur.filter((l) => l !== letter) : [...cur, letter]).sort().join("|") });
                    } else {
                      setDraft({ ...draft, answer: "ABCDE"[i] });
                    }
                  }}
                  className={`h-8 w-8 shrink-0 rounded-lg border text-xs font-semibold ${draft.answer.split("|").includes("ABCDE"[i]) ? "border-[#0E9F6E] bg-[#EAF7F0] text-[#0E9F6E]" : "border-[#E2E5EE] text-[#6B7280]"}`}
                >
                  {"ABCDE"[i]}
                </button>
                <input
                  value={opt}
                  onChange={(e) => {
                    const next = [...options];
                    next[i] = e.target.value;
                    setDraft({ ...draft, options: next });
                  }}
                  placeholder={`Pilihan ${"ABCDE"[i]}`}
                  className="w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]"
                />
              </div>
            ))}
          </div>
        )}
        {!withOptions && (
          <label className="block text-xs font-medium text-[#4A5163]">
            Kunci jawaban
            <input value={draft.answer} onChange={(e) => setDraft({ ...draft, answer: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]" />
          </label>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-medium text-[#4A5163]">
            Poin
            <input type="number" min={1} value={draft.points} onChange={(e) => setDraft({ ...draft, points: Number(e.target.value) || 1 })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]" />
          </label>
          <label className="block text-xs font-medium text-[#4A5163]">
            Tingkat kesulitan
            <select value={draft.difficulty} onChange={(e) => setDraft({ ...draft, difficulty: e.target.value as BankQuestion["difficulty"] })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none">
              {["Mudah", "Sedang", "Sulit"].map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
        </div>
        <label className="block text-xs font-medium text-[#4A5163]">
          Pembahasan (opsional)
          <textarea value={draft.explanation ?? ""} onChange={(e) => setDraft({ ...draft, explanation: e.target.value })} className="mt-1 min-h-[60px] w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]" />
        </label>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button onClick={onClose} className="rounded-lg border border-[#E2E5EE] px-3.5 py-2 text-sm text-[#4A5163]">Cancel</button>
        <button onClick={onSave} className="rounded-lg bg-[#5B60D6] px-4 py-2 text-sm font-semibold text-white">Simpan</button>
      </div>
    </Dialog>
  );
}

/* ------------------------------ Ruang ujian ---------------------------- */

function ExamRooms({ data, persist }: { data: AppData; persist: (d: AppData) => void }) {
  const [subject, setSubject] = useState<string | null>(null);
  const [detail, setDetail] = useState<Exam | null>(null);
  const [editing, setEditing] = useState<Exam | null>(null);

  const subjects = useMemo(() => {
    const counts = new Map<string, number>();
    data.exams.filter((e) => !e.archived).forEach((e) => counts.set(e.subject, (counts.get(e.subject) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [data.exams]);

  if (!subject) {
    return (
      <div>
        <h1 className="text-lg font-bold">Ruang Ujian Berdasarkan Mapel</h1>
        <div className="mt-2 rounded-xl border border-[#D9DBF4] bg-[#F7F8FC] px-4 py-3 text-[11px] text-[#4A5163]">
          Ruang ujian dikelompokkan per mata pelajaran. Buka satu mapel untuk melihat dan mengatur ruangnya.
        </div>
        <div className="mt-3 flex flex-col gap-3 rounded-xl border border-[#E2E5EE] bg-white px-4 py-3 sm:flex-row sm:items-center">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#EFF0FD] text-[#5B60D6]"><BookOpen size={17} /></span>
          <div className="min-w-0 flex-1">
            <span className="rounded-full bg-[#EFF0FD] px-2 py-0.5 text-[10px] font-semibold text-[#5B60D6]">Panduan Lengkap</span>
            <p className="mt-1 text-sm font-bold">Belajar Membuat Ruang Ujian CBT</p>
            <p className="text-[11px] text-[#6B7280]">Atur jadwal, token, dan peserta sebelum ujian dibuka.</p>
          </div>
          <button onClick={() => setSubject(subjects[0]?.[0] ?? null)} disabled={subjects.length === 0} className="inline-flex items-center gap-1 rounded-lg border border-[#E2E5EE] px-3 py-2 text-xs font-semibold text-[#4A5163] disabled:opacity-40">
            Buka Panduan <ChevronRight size={13} />
          </button>
        </div>
        <Card className="mt-3 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#EEF0F6] text-[10px] uppercase tracking-[0.12em] text-[#878D9E]">
                <th className="px-4 py-3 font-medium">No.</th>
                <th className="px-4 py-3 font-medium">Nama Mata Pelajaran</th>
                <th className="px-4 py-3 text-center font-medium">Jumlah Ruang Ujian</th>
                <th className="px-4 py-3 text-center font-medium">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map(([name, count], i) => (
                <tr key={name} className="border-b border-[#F1F3F8] last:border-0">
                  <td className="px-4 py-3 text-center text-[#6B7280]">{i + 1}</td>
                  <td className="px-4 py-3 text-center font-medium">{name}</td>
                  <td className="px-4 py-3 text-center">{count}</td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => setSubject(name)} className="rounded-lg bg-[#5B60D6] px-3 py-1.5 text-xs font-semibold text-white">Kelola Ruang Ujian</button>
                  </td>
                </tr>
              ))}
              {subjects.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-xs text-[#6B7280]">Belum ada ujian.</td></tr>}
            </tbody>
          </table>
        </Card>
      </div>
    );
  }

  const rooms = data.exams.filter((e) => e.subject === subject && !e.archived);
  const archivedRooms = data.exams.filter((e) => e.subject === subject && e.archived);
  return (
    <div>
      <button onClick={() => setSubject(null)} className="mb-1 text-[11px] text-[#878D9E] hover:text-[#5B60D6]">← Ruang Ujian Berdasarkan Mapel</button>
      <p className="text-[11px] text-[#6B7280]">
        <a className="font-semibold text-[#5B60D6] underline underline-offset-2" href="https://wa.me/6281234567890?text=Tutorial%20ruang%20ujian" target="_blank" rel="noreferrer">Tutorial pembuatan bank soal dan ruang ujian</a>
      </p>
      <h1 className="mt-1 text-lg font-bold">Ruang Ujian · {subject}</h1>

      <Card className="mt-3 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF0F6] px-4 py-3">
          <p className="text-xs text-[#6B7280]">Hasil: {rooms.length} ruang</p>
          <p className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E5EE] px-3 py-1.5 text-xs text-[#6B7280]"><Search size={12} /> Cari Data</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-xs">
            <thead>
              <tr className="border-b border-[#EEF0F6] text-left text-[10px] uppercase tracking-[0.1em] text-[#878D9E]">
                <th className="px-4 py-3 font-medium">Nama Kelas</th>
                <th className="px-4 py-3 font-medium">Deskripsi</th>
                <th className="px-4 py-3 font-medium">Kode</th>
                <th className="px-4 py-3 font-medium">Publish Status</th>
                <th className="px-4 py-3 font-medium">Publish Date</th>
                <th className="px-4 py-3 font-medium">Waktu Ujian</th>
                <th className="px-4 py-3 text-center font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((e) => {
                const classes = data.classes.filter((c) => (e.classIds ?? []).includes(c.id));
                return (
                  <tr key={e.id} className="border-b border-[#F1F3F8] last:border-0">
                    <td className="px-4 py-3 font-medium">{classes.map((c) => c.name).join(", ") || "Semua kelas"}</td>
                    <td className="px-4 py-3 text-[#6B7280]">{e.title}</td>
                    <td className="px-4 py-3 font-mono">{e.token}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${e.status === "Draft" ? "bg-[#F1F3F8] text-[#6B7280]" : "bg-[#EAF7F0] text-[#0E9F6E]"}`}>
                        {e.status === "Draft" ? "NO" : "YES"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#6B7280]">{longDate(e.date)}</td>
                    <td className="px-4 py-3 text-[#6B7280]">{longDate(e.date)}, {e.start}–{e.end ?? "selesai"} GMT+07:00</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-center gap-1">
                        <button onClick={() => setEditing(e)} className="rounded-md border border-[#E2E5EE] px-2 py-1 text-[10px]">Ubah</button>
                                                 <button
                          onClick={async () => {
                            if (!(await confirmDialog({ title: "Arsipkan ujian ini?", message: `"${e.title}" akan disembunyikan seperti dihapus. Soal dan nilai tetap tersimpan dan bisa dipulihkan.`, confirmLabel: "Arsipkan", tone: "danger" }))) return;
                            persist({ ...data, exams: data.exams.map((x) => (x.id === e.id ? { ...x, archived: true } : x)) });
                          }}
                          className="rounded-md border border-[#E2E5EE] px-2 py-1 text-[10px]"
                        >
                          Arsipkan
                        </button>
                        <button onClick={() => setDetail(e)} className="rounded-md bg-[#EFF0FD] px-2 py-1 text-[10px] font-semibold text-[#5B60D6]">Detail</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rooms.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-[#6B7280]">Belum ada ruang ujian.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      {archivedRooms.length > 0 && (
        <Card className="mt-4 p-4">
          <p className="text-sm font-bold">Ujian diarsipkan</p>
          <p className="mt-1 text-[11px] text-[#6B7280]">Ujian berikut disembunyikan seperti dihapus. Pulihkan untuk menampilkannya kembali beserta soal dan nilainya.</p>
          <div className="mt-3 space-y-2">
            {archivedRooms.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#EEF0F6] px-3 py-2 text-xs">
                <span className="font-semibold">{e.title}</span>
                <span className="text-[#6B7280]">{longDate(e.date)} · {e.start}–{e.end ?? "selesai"} · {e.token}</span>
                <button
                  onClick={async () => {
                    if (!(await confirmDialog({ title: `Pulihkan ujian "${e.title}"?`, message: "Ujian, soal, dan nilainya akan tampil kembali.", confirmLabel: "Pulihkan" }))) return;
                    persist({ ...data, exams: data.exams.map((x) => (x.id === e.id ? { ...x, archived: false } : x)) });
                  }}
                  className="ml-auto rounded-md bg-[#5B60D6] px-2.5 py-1 text-[10px] font-semibold text-white"
                >
                  Pulihkan
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Dialog open={!!detail} onClose={() => setDetail(null)} title={detail?.title ?? "Detail Ujian"} subtitle={detail ? `${detail.subject} · ${longDate(detail.date)}` : undefined}>
        {detail && (
          <div className="space-y-2 text-sm text-[#4A5163]">
            <p>Token: <b>{detail.token}</b></p>
            <p>Waktu: {detail.start}–{detail.end ?? "selesai"} WIB</p>
            <p>Durasi: {detail.duration} menit · KKM {detail.kkm ?? 75}</p>
            <p>Soal: {data.examQuestions.filter((q) => q.examId === detail.id).length}</p>
            <p>Peserta: {data.examResults.filter((r) => r.examId === detail.id).length} mengumpulkan</p>
            <p>Status: {examStatusNow(detail)}</p>
          </div>
        )}
      </Dialog>

      <Dialog open={!!editing} onClose={() => setEditing(null)} title="Ubah Ruang Ujian" subtitle={editing?.title}>
        {editing && (
          <div className="space-y-3">
            <label className="block text-xs font-medium text-[#4A5163]">Tanggal
              <input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm" />
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-[#4A5163]">
              <input type="checkbox" checked={Boolean(editing.repeat)} onChange={(e) => setEditing({ ...editing, repeat: e.target.checked })} />
              Ulangi Ujian (Ruang Ujian Berulang) — akses penuh 00.01–23.59
            </label>
            {editing.repeat ? (
              <label className="block text-xs font-medium text-[#4A5163]">Sampai tanggal
                <input type="date" value={editing.repeatUntil ?? editing.date} onChange={(e) => setEditing({ ...editing, repeatUntil: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm" />
              </label>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-[#4A5163]">Mulai
                  <input type="time" value={editing.start} onChange={(e) => setEditing({ ...editing, start: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-medium text-[#4A5163]">Batas
                  <input type="time" value={editing.end ?? ""} onChange={(e) => setEditing({ ...editing, end: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm" />
                </label>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-[#4A5163]">Durasi (menit)
                <input type="number" min={1} value={editing.duration} onChange={(e) => setEditing({ ...editing, duration: Number(e.target.value) || 1 })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm" />
              </label>
              <label className="block text-xs font-medium text-[#4A5163]">Token
                <input value={editing.token} onChange={(e) => setEditing({ ...editing, token: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm" />
              </label>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#4A5163]">
              <input type="checkbox" checked={Boolean(editing.examBrowserOnly)} onChange={(e) => setEditing({ ...editing, examBrowserOnly: e.target.checked })} />
              Mode Exam Browser (tolak browser biasa)
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-[#4A5163]">
              <input type="checkbox" checked={Boolean(editing.antiCheat)} onChange={(e) => setEditing({ ...editing, antiCheat: e.target.checked })} />
              Mode Anti-Curang (deteksi keluar-masuk layar)
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-[#4A5163]">Batas keluar-masuk
                <input type="number" min={0} value={editing.maxExits ?? 0} onChange={(e) => setEditing({ ...editing, maxExits: Math.max(0, Number(e.target.value) || 0) })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm" />
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-[#4A5163]">
                <input type="checkbox" checked={editing.forbidCopy !== false} onChange={(e) => setEditing({ ...editing, forbidCopy: e.target.checked })} />
                Proteksi anti copy-paste
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setEditing(null)} className="rounded-lg border border-[#E2E5EE] px-3.5 py-2 text-sm text-[#4A5163]">Cancel</button>
              <button
                onClick={() => {
                  const prev = data.exams.find((x) => x.id === editing.id);
                  const nextExam = { ...editing };
                  const scheduleChanged = Boolean(prev) && (
                    prev!.date !== nextExam.date ||
                    prev!.start !== nextExam.start ||
                    (prev!.end ?? "") !== (nextExam.end ?? "") ||
                    prev!.repeat !== nextExam.repeat ||
                    (prev!.repeatUntil ?? "") !== (nextExam.repeatUntil ?? "") ||
                    prev!.duration !== nextExam.duration
                  );
                  if (prev && scheduleChanged && nextExam.status !== "Draft") {
                    nextExam.status = examStatusBySchedule(nextExam);
                  }
                  persist({ ...data, exams: data.exams.map((x) => (x.id === editing.id ? nextExam : x)) });
                  setEditing(null);
                }}
                className="rounded-lg bg-[#5B60D6] px-4 py-2 text-sm font-semibold text-white"
              >
                Simpan
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

/* ------------------------------ Jadwal ujian --------------------------- */

function ExamSchedule({ data }: { data: AppData }) {
  return (
    <div>
      <h1 className="text-lg font-bold">Jadwal Ujian</h1>
      <p className="text-xs text-[#6B7280]">Seluruh ujian yang tercatat di sekolah.</p>
      <div className="mt-4 space-y-2">
        {data.exams.filter((e) => !e.archived).map((e) => (
          <Card key={e.id} className="flex flex-wrap items-center gap-3 p-4 text-xs">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{e.title}</p>
              <p className="text-[#6B7280]">{e.subject} · {longDate(e.date)} · {e.start}–{e.end ?? "selesai"} WIB</p>
            </div>
            <span className="rounded-full bg-[#EFF0FD] px-2.5 py-1 font-semibold text-[#5B60D6]">{examStatusNow(e)}</span>
            <span className="font-mono text-[#6B7280]">{e.token}</span>
          </Card>
        ))}
        {data.exams.filter((e) => !e.archived).length === 0 && <Card className="p-8 text-center text-xs text-[#6B7280]">Belum ada ujian.</Card>}
      </div>
    </div>
  );
}

/* ------------------------------- Nilai siswa --------------------------- */

function Scores({ data, persist, onBack }: { data: AppData; persist: (d: AppData) => void; onBack: () => void }) {
  const [examId, setExamId] = useState(data.exams.find((e) => !e.archived)?.id ?? "");
  const [classId, setClassId] = useState("all");
  const [detail, setDetail] = useState<Student | null>(null);
  const [essay, setEssay] = useState<Student | null>(null);
  const [view, setView] = useState<"nilai" | "absensi" | "aktivitas" | null>(null);
  const [analysis, setAnalysis] = useState(false);
  const exam = data.exams.find((e) => e.id === examId && !e.archived);

  const students = useMemo(() => {
    const classes = exam ? (exam.classIds?.length ? exam.classIds : exam.classId ? [exam.classId] : []) : [];
    return data.students.filter((s) => s.status === "Aktif" && (classes.length === 0 || classes.includes(s.classId)) && (classId === "all" || s.classId === classId));
  }, [data.students, exam, classId]);

  const rows = students.map((s) => {
    const result = data.examResults.find((r) => r.examId === exam?.id && r.studentId === s.id);
    return { student: s, result, blocked: examResultBlocked(result, exam?.maxExits) };
  });

  const exportScores = () => {
    const sheet = XLSX.utils.json_to_sheet(rows.map((r, i) => ({
      NO: i + 1,
      STATUS: r.result?.status === "Selesai" ? "Sudah dikerjakan" : "Belum dikerjakan",
      NAMA: r.student.name,
      NILAI: r.result?.score ?? "",
      DIKIRIM: r.result?.submittedAt ?? "",
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Nilai");
    XLSX.writeFile(wb, `nilai-${exam?.title ?? "ujian"}.xlsx`);
  };

  const questions = exam ? data.examQuestions.filter((q) => q.examId === exam.id) : [];
  const pkg = exam ? data.questionPackages.find((p) => p.id === exam.packageId) : undefined;
  const scoreOf = (answers: Record<string, string> | undefined) =>
    gradeAnswers(questions, answers ?? {}, { format: pkg?.scoringFormat ?? "Standar", weights: pkg?.weights }).score;

  const stopResult = (resultId: string) => {
    if (!exam) return;
    persist({
      ...data,
      examResults: data.examResults.map((r) => (r.id === resultId ? {
        ...r,
        score: scoreOf(r.answers),
        status: "Selesai" as const,
        submittedAt: formatJakartaDateTime(),
        blocked: false,
      } : r)),
    });
  };

  const stopOne = async (studentName: string, resultId: string) => {
    if (!(await confirmDialog({ title: `Hentikan ujian ${studentName}?`, message: "Ujian langsung berakhir, status menjadi Sudah Mengerjakan, dan nilai langsung tersimpan.", confirmLabel: "Hentikan" }))) return;
    stopResult(resultId);
  };

  const stopAll = async () => {
    if (!exam) return;
    const active = data.examResults.filter((r) => r.examId === exam.id && r.status === "Mengerjakan");
    if (active.length === 0) return;
    if (!(await confirmDialog({ title: "Hentikan ujian massal?", message: `${active.length} siswa yang masih mengerjakan akan langsung dihentikan dan dinilai.`, confirmLabel: "Hentikan Semua", tone: "danger" }))) return;
    const ids = new Set(active.map((r) => r.id));
    const now = formatJakartaDateTime();
    persist({
      ...data,
      examResults: data.examResults.map((r) => (ids.has(r.id) ? {
        ...r,
        score: scoreOf(r.answers),
        status: "Selesai" as const,
        submittedAt: now,
        blocked: false,
      } : r)),
    });
  };

  const addLimit = (resultId: string) => {
    const max = exam?.maxExits ?? 0;
    persist({
      ...data,
      examResults: data.examResults.map((r) => {
        if (r.id !== resultId) return r;
        const extraLimit = (r.extraLimit ?? 0) + 1;
        const blocked = examResultBlocked({ exitCount: r.exitCount, extraLimit }, max);
        return { ...r, extraLimit, blocked };
      }),
    });
  };

  // Buka blokir siswa: kuota tambahan dinaikkan sampai mencukupi catatan keluar-masuk.
  const unblock = (resultId: string) => {
    const max = exam?.maxExits ?? 0;
    persist({
      ...data,
      examResults: data.examResults.map((r) => {
        if (r.id !== resultId) return r;
        const needed = Math.max(0, (r.exitCount ?? 0) - max);
        const extraLimit = Math.max(r.extraLimit ?? 0, needed);
        return { ...r, extraLimit, blocked: false };
      }),
    });
  };

  const resetOne = async (studentName: string, resultId: string) => {
    if (!(await confirmDialog({ title: `Reset ujian ${studentName}?`, message: "Nilai lama dihapus dan siswa dapat masuk kembali memakai kode ujian yang sama selama jadwal aktif.", tone: "danger", confirmLabel: "Reset" }))) return;
    persist({ ...data, examResults: data.examResults.filter((r) => r.id !== resultId) });
  };

  return (
    <div>
      <h1 className="text-lg font-bold">Nilai Siswa</h1>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {[
          { label: "Analisis PG", icon: ListChecks, action: () => setAnalysis(true) },
          { label: "Print", icon: Printer, action: () => window.print() },
          { label: "Export", icon: Download, action: exportScores },
          { label: "Absensi", icon: ClipboardCheck, action: () => setView("absensi") },
          { label: "Nilai", icon: Trophy, action: () => setView("nilai") },
          { label: "Aktivitas", icon: FileText, action: () => setView("aktivitas") },
          { label: "Hentikan Massal", icon: CheckCircle2, action: stopAll },
          { label: "Kembali", icon: ArrowRight, action: onBack },
        ].map((b) => (
          <button key={b.label} onClick={b.action} className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E5EE] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#4A5163] hover:border-[#B9BCF0]">
            <b.icon size={12} /> {b.label}
          </button>
        ))}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-[#878D9E]">Pilih Kelas</span>
          <select value={classId} onChange={(e) => setClassId(e.target.value)} className="rounded-lg border border-[#E2E5EE] bg-white px-2.5 py-1.5 text-xs">
            <option value="all">Semua</option>
            {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={examId} onChange={(e) => setExamId(e.target.value)} className="max-w-[240px] rounded-lg border border-[#E2E5EE] bg-white px-2.5 py-1.5 text-xs">
            {data.exams.filter((e) => !e.archived).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
        </div>
      </div>

      <Card className="mt-3 overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EEF0F6] px-4 py-2.5 text-[11px] text-[#6B7280]">
          <span>Show {rows.length} entries</span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E5EE] px-2.5 py-1.5"><Search size={11} /> Search</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-[#EEF0F6] text-left text-[10px] uppercase tracking-[0.1em] text-[#878D9E]">
                <th className="px-4 py-3 font-medium">No.</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Nama Lengkap</th>
                <th className="px-4 py-3 font-medium">Keluar/Masuk</th>
                <th className="px-4 py-3 text-center font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.student.id} className="border-b border-[#F1F3F8] last:border-0">
                  <td className="px-4 py-3 text-center text-[#6B7280]">{i + 1}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${r.blocked ? "bg-[#FDECEF] text-[#BE123C]" : r.result?.status === "Selesai" ? "bg-[#EAF7F0] text-[#0E9F6E]" : "bg-[#F1F3F8] text-[#6B7280]"}`}>
                      {r.blocked ? "Terblokir" : r.result?.status === "Selesai" ? "Sudah dikerjakan" : r.result?.status === "Mengerjakan" ? "Sedang mengerjakan" : "Belum dikerjakan"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium">{r.student.name}</td>
                  <td className="px-4 py-3 text-xs text-[#6B7280]">
                    {r.result?.exitCount ?? 0}{(exam?.maxExits ?? 0) > 0 ? ` / ${exam?.maxExits}${r.result?.extraLimit ? ` +${r.result.extraLimit} Limit` : ""}` : ""}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap justify-center gap-1">
                      <button onClick={() => setDetail(r.student)} className="rounded-md border border-[#E2E5EE] px-2 py-1 text-[10px]">Lihat</button>
                      <button onClick={() => setEssay(r.student)} className="rounded-md border border-[#E2E5EE] px-2 py-1 text-[10px]">Penilaian Essai</button>
                      {r.result && (
                        <>
                          <button onClick={() => addLimit(r.result!.id)} className="rounded-md border border-[#D9DBF4] px-2 py-1 text-[10px] font-semibold text-[#5B60D6]" title="Tambah kuota keluar-masuk">+Limit</button>
                          {r.blocked && (
                            <button onClick={() => unblock(r.result!.id)} className="rounded-md border border-[#BBE7D2] bg-[#EAF7F0] px-2 py-1 text-[10px] font-semibold text-[#047857]" title="Buka blokir siswa ini">Buka Blokir</button>
                          )}
                          {r.result.status === "Mengerjakan" && (
                            <button onClick={() => void stopOne(r.student.name, r.result!.id)} className="rounded-md border border-[#F0DCBB] px-2 py-1 text-[10px] text-[#B45309]">Hentikan</button>
                          )}
                          <button onClick={() => void resetOne(r.student.name, r.result!.id)} className="rounded-md border border-[#F5C2C7] px-2 py-1 text-[10px] text-[#BE123C]">Reset</button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-[#6B7280]">Tidak ada peserta.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={!!detail} onClose={() => setDetail(null)} title={detail?.name ?? "Jawaban Siswa"} wide>
        {detail && (() => {
          const result = data.examResults.find((r) => r.examId === exam?.id && r.studentId === detail.id);
          if (!result) return <p className="text-sm text-[#6B7280]">Siswa belum mengerjakan ujian ini.</p>;
          return (
            <div className="space-y-2">
              <p className="text-xs text-[#6B7280]">Nilai total: <b>{result.score}</b> · dikirim {result.submittedAt ?? "—"}</p>
              <p className="text-xs text-[#6B7280]">Keluar-masuk: <b>{result.exitCount ?? 0}</b>{examResultBlocked(result, exam?.maxExits) ? " · TERBLOKIR" : ""}{result.extraLimit ? ` · +${result.extraLimit} Limit` : ""}</p>
              {(result.activityLog ?? []).length > 0 && (
                <div className="rounded-lg border border-[#EEF0F6] p-2 text-[11px] text-[#6B7280]">
                  <p className="font-semibold text-[#4A5163]">Aktivitas keluar-masuk</p>
                  {(result.activityLog ?? []).slice(-10).map((a, i) => <p key={i}>{a.at} · {a.type}</p>)}
                </div>
              )}
              {questions.map((q, i) => {
                const given = result.answers?.[q.id] ?? "";
                const correct = q.type === "Uraian" ? null : given.trim() === q.answer.trim();
                return (
                  <div key={q.id} className="rounded-lg border border-[#EEF0F6] p-3 text-xs">
                    <p className="font-semibold">Soal {i + 1}</p>
                    <p className="mt-1 text-[#4A5163]">{q.text}</p>
                    <p className="mt-1">Jawaban siswa: <b>{given || "—"}</b></p>
                    <p>Kunci: <b>{q.answer}</b>{correct === null ? " (dinilai manual)" : correct ? " · benar" : " · salah"}</p>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </Dialog>

      <Dialog open={!!essay} onClose={() => setEssay(null)} title={`Penilaian Essai · ${essay?.name ?? ""}`}>
        {essay && (() => {
          const result = data.examResults.find((r) => r.examId === exam?.id && r.studentId === essay.id);
          if (!result) return <p className="text-sm text-[#6B7280]">Siswa belum mengerjakan ujian ini.</p>;
          const essays = questions.filter((q) => q.type === "Uraian" || q.type === "Isian Singkat");
          return (
            <div className="space-y-3">
              {essays.map((q) => (
                <div key={q.id} className="rounded-lg border border-[#EEF0F6] p-3 text-xs">
                  <p className="font-semibold">{q.text}</p>
                  <p className="mt-1 text-[#4A5163]">{result.answers?.[q.id] || "Tidak dijawab"}</p>
                </div>
              ))}
              {essays.length === 0 && <p className="text-xs text-[#6B7280]">Ujian ini tidak punya soal essai.</p>}
              <label className="block text-xs font-medium text-[#4A5163]">
                Nilai akhir siswa
                <input
                  type="number"
                  min={0}
                  max={100}
                  defaultValue={result.score}
                  onBlur={(e) => {
                    const score = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                    persist({ ...data, examResults: data.examResults.map((r) => (r.id === result.id ? { ...r, score, status: "Selesai" } : r)) });
                  }}
                  className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm"
                />
              </label>
              <p className="text-[10px] text-[#878D9E]">Nilai tersimpan saat kolom ditinggalkan.</p>
            </div>
          );
        })()}
      </Dialog>

      <Dialog open={analysis} onClose={() => setAnalysis(false)} title="Analisis Pilihan Ganda" wide>
        <div className="space-y-1.5 text-xs">
          {questions.map((q, i) => {
            const answered = data.examResults.filter((r) => r.examId === exam?.id && (r.answers?.[q.id] ?? "").trim());
            const correct = answered.filter((r) => r.answers?.[q.id] === q.answer).length;
            return (
              <div key={q.id} className="flex items-center gap-2 rounded-lg border border-[#EEF0F6] px-3 py-2">
                <span className="w-8 shrink-0 text-[#878D9E]">#{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{q.text}</span>
                <span className="shrink-0 text-[#6B7280]">{correct}/{answered.length} benar</span>
              </div>
            );
          })}
          {questions.length === 0 && <p className="text-[#6B7280]">Belum ada soal.</p>}
        </div>
      </Dialog>

      <Dialog open={view !== null} onClose={() => setView(null)} title={view === "absensi" ? "Absensi Peserta" : view === "aktivitas" ? "Aktivitas Pengumpulan" : "Daftar Nilai"}>
        <div className="max-h-[60vh] space-y-1 overflow-y-auto text-xs">
          {rows.map((r) => (
            <div key={r.student.id} className="flex items-center gap-2 rounded-lg border border-[#EEF0F6] px-3 py-2">
              <span className="min-w-0 flex-1 truncate">{r.student.name}</span>
              <span className="text-[#6B7280]">
                {view === "aktivitas" ? `${r.result?.submittedAt ?? "belum"} · keluar-masuk ${r.result?.exitCount ?? 0}${(r.result?.activityLog ?? []).length ? ` · ${r.result!.activityLog!.slice(-1)[0].type}` : ""}` : view === "nilai" ? `Nilai ${r.result?.score ?? "—"}` : r.result?.status === "Selesai" ? "Hadir" : "Belum"}
              </span>
            </div>
          ))}
        </div>
      </Dialog>
    </div>
  );
}

/* --------------------------- Daftar akun siswa ------------------------- */

const blankStudent = (): Student => ({
  id: "", nis: "", nisn: "", name: "", gender: "L", classId: "", birthDate: "", phone: "",
  address: "", parentName: "", status: "Aktif", joined: new Date().toISOString().slice(0, 10),
});

function StudentAccounts({ data, persist }: { data: AppData; persist: (d: AppData) => void; notify?: unknown }) {
  const [adding, setAdding] = useState<Student | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);

  const students = data.students.filter((s) =>
    !q.trim() || s.name.toLowerCase().includes(q.toLowerCase()) || s.nis.includes(q),
  );

  const accountFor = (s: Student) =>
    data.users.find((u) => u.studentId === s.id) ??
    data.users.find((u) => (u.username ?? "") === (s.nisn ?? s.nis));

  const addStudent = () => {
    if (!adding) return;
    if (!adding.name.trim() || !adding.nis.trim() || !adding.classId) return;
    const id = newId("s");
    const username = adding.nisn?.trim() || adding.nis;
    const student: Student = { ...adding, id };
    const account: UserAccount = {
      id: newId("u"), name: adding.name, email: "", role: "Murid", status: "Aktif",
      lastLogin: null, username, password: "12345678", services: ["E-Ujian"],
      classIds: [adding.classId], studentId: id,
    };
    persist({ ...data, students: [student, ...data.students], users: [account, ...data.users] });
    setAdding(null);
  };

  const runImport = async () => {
    if (!pendingFile) return;
    setBusy(true);
    try {
      await importStudentWorkbook(
        pendingFile,
        data,
        (key, items) => persist({ ...data, [key]: items } as AppData),
        () => undefined,
      );
      setImportOpen(false);
      setPendingFile(null);
      setFileName("");
    } finally {
      setBusy(false);
    }
  };

  const resetPasswords = async () => {
    if (!(await confirmDialog({
      title: "Reset kata sandi semua akun siswa?",
      message: "Kata sandi di daftar akun kembali menjadi 12345678.",
      confirmLabel: "Reset",
    }))) return;
    persist({
      ...data,
      users: data.users.map((u) => (u.role === "Murid" ? { ...u, password: "12345678" } : u)),
    });
  };

  const exportAttendance = () => {
    const sheet = XLSX.utils.json_to_sheet(students.map((s, i) => ({
      NO: i + 1, NIS: s.nis, NISN: s.nisn ?? "", NAMA: s.name,
      KELAS: data.classes.find((c) => c.id === s.classId)?.name ?? "", STATUS: s.status,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Absensi");
    XLSX.writeFile(wb, "absensi-siswa.xlsx");
  };

  return (
    <div>
      <div className="rounded-xl border border-[#D9DBF4] bg-white p-4 text-xs leading-relaxed text-[#4A5163]">
        <p className="font-semibold text-[#171A2B]">Ketentuan akun siswa</p>
        <p className="mt-1">Username siswa memakai NISN. Kata sandi awal 12345678. Akun login dibuat administrator lewat aplikasi pengelola.</p>
      </div>

      <Card className="mt-3 overflow-hidden">
        <div className="border-b border-[#EEF0F6] px-4 py-3">
          <p className="text-sm font-bold">Daftar Akun Siswa</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button onClick={() => setAdding(blankStudent())} className="rounded-lg bg-[#5B60D6] px-3 py-1.5 text-xs font-semibold text-white">Tambah Siswa</button>
            <button onClick={() => setImportOpen(true)} className="rounded-lg border border-[#E2E5EE] px-3 py-1.5 text-xs font-medium">Import Siswa</button>
            <button onClick={resetPasswords} className="rounded-lg border border-[#E2E5EE] px-3 py-1.5 text-xs font-medium">Mass Reset Password</button>
            <button onClick={exportAttendance} className="rounded-lg border border-[#E2E5EE] px-3 py-1.5 text-xs font-medium">Export Absensi</button>
            <button onClick={() => window.print()} className="rounded-lg border border-[#E2E5EE] px-3 py-1.5 text-xs font-medium">Cetak Kartu Ujian</button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF0F6] px-4 py-2 text-[11px] text-[#6B7280]">
          <span>Show {students.length} entries</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="rounded-lg border border-[#E2E5EE] px-2.5 py-1.5 text-xs outline-none" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-[#EEF0F6] text-left text-[10px] uppercase tracking-[0.1em] text-[#878D9E]">
                <th className="px-3 py-3 font-medium">
                  <input
                    type="checkbox"
                    checked={students.length > 0 && students.every((s) => checked.has(s.id))}
                    onChange={(e) => setChecked(e.target.checked ? new Set(students.map((s) => s.id)) : new Set())}
                    aria-label="Pilih semua"
                  />
                </th>
                <th className="px-3 py-3 font-medium">No.</th>
                <th className="px-3 py-3 font-medium">NIS</th>
                <th className="px-3 py-3 font-medium">Data Siswa</th>
                <th className="px-3 py-3 font-medium">Username</th>
                <th className="px-3 py-3 font-medium">Kata Sandi</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s, i) => {
                const acc = accountFor(s);
                return (
                  <tr key={s.id} className="border-b border-[#F1F3F8] last:border-0">
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={checked.has(s.id)}
                        onChange={(e) => {
                          const next = new Set(checked);
                          if (e.target.checked) next.add(s.id); else next.delete(s.id);
                          setChecked(next);
                        }}
                        aria-label={`Pilih ${s.name}`}
                      />
                    </td>
                    <td className="px-3 py-2.5 text-[#6B7280]">{i + 1}</td>
                    <td className="px-3 py-2.5 font-mono text-xs">{s.nis}</td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium">{s.name}</p>
                      <p className="text-[11px] text-[#878D9E]">{data.classes.find((c) => c.id === s.classId)?.name ?? "—"}</p>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs">{acc?.username ?? s.nisn ?? "—"}</td>
                    <td className="px-3 py-2.5 font-mono text-xs">{acc?.password ?? "—"}</td>
                  </tr>
                );
              })}
              {students.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-[#6B7280]">Belum ada siswa.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={!!adding} onClose={() => setAdding(null)} title="Tambah Siswa" subtitle="Lengkapi data pokok siswa.">
        {adding && (
          <div className="space-y-2.5">
            {[
              ["Nama lengkap", "name"], ["NIS", "nis"], ["NISN (username login)", "nisn"],
            ].map(([label, key]) => (
              <label key={key} className="block text-xs font-medium text-[#4A5163]">
                {label}
                <input
                  value={String((adding as unknown as Record<string, string>)[key] ?? "")}
                  onChange={(e) => setAdding({ ...adding, [key]: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]"
                />
              </label>
            ))}
            <label className="block text-xs font-medium text-[#4A5163]">
              Kelas
              <select value={adding.classId} onChange={(e) => setAdding({ ...adding, classId: e.target.value })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm">
                <option value="">Pilih kelas</option>
                {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="block text-xs font-medium text-[#4A5163]">
              Jenis kelamin
              <select value={adding.gender} onChange={(e) => setAdding({ ...adding, gender: e.target.value as "L" | "P" })} className="mt-1 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm">
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setAdding(null)} className="rounded-lg border border-[#E2E5EE] px-3.5 py-2 text-sm text-[#4A5163]">Cancel</button>
              <button onClick={addStudent} className="rounded-lg bg-[#5B60D6] px-4 py-2 text-sm font-semibold text-white">Simpan</button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog open={importOpen} onClose={() => setImportOpen(false)} title="Import Siswa">
        <div className="rounded-xl border border-[#E2E5EE] p-4">
          <p className="text-xs font-semibold text-[#4A5163]">Tarik data otomatis</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              onClick={() => {
                const ws = XLSX.utils.aoa_to_sheet([["NIS", "NISN", "Nama Lengkap", "L/P", "Kelas", "Nama Wali", "Telepon", "Alamat"]]);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, "Siswa");
                XLSX.writeFile(wb, "template-import-siswa.xlsx");
              }}
              className="rounded-lg border border-[#E2E5EE] px-3 py-1.5 text-xs font-medium"
            >
              Import dari Dapodik
            </button>
            <button
              onClick={() => {
                const ws = XLSX.utils.aoa_to_sheet([["NIS", "NISN", "Nama Lengkap", "L/P", "Kelas", "Nama Wali", "Telepon", "Alamat"]]);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, "Siswa");
                XLSX.writeFile(wb, "template-import-siswa.xlsx");
              }}
              className="rounded-lg border border-[#E2E5EE] px-3 py-1.5 text-xs font-medium"
            >
              Import dari EMIS
            </button>
          </div>
          <p className="mt-3 text-center text-[10px] uppercase tracking-[0.14em] text-[#878D9E]">Atau upload file excel</p>
          <p className="mt-2 text-[11px] text-[#6B7280]">Maksimal 50 siswa per kelas. Satu lembar Excel untuk satu kelas.</p>
          <div className="mt-2 flex flex-wrap gap-3 text-[11px]">
            <button
              onClick={() => {
                const ws = XLSX.utils.aoa_to_sheet([["NIS", "NISN", "Nama Lengkap", "L/P", "Kelas"]]);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, "Siswa");
                XLSX.writeFile(wb, "template-import-siswa.xlsx");
              }}
              className="font-semibold text-[#5B60D6] underline underline-offset-2"
            >
              Unduh template
            </button>
            <a href="https://wa.me/6281234567890?text=Panduan%20import%20siswa" target="_blank" rel="noreferrer" className="font-semibold text-[#5B60D6] underline underline-offset-2">Lihat Panduan Import Siswa</a>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-[#D9DCEC] px-3 py-3">
            <button onClick={() => fileRef.current?.click()} className="rounded-lg bg-[#EFF0FD] px-3 py-1.5 text-xs font-semibold text-[#5B60D6]">Choose File</button>
            <span className="text-[11px] text-[#6B7280]">{fileName || "Pilih file anda"}</span>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setPendingFile(file);
                setFileName(file?.name ?? "");
                e.target.value = "";
              }}
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setImportOpen(false)} className="rounded-lg border border-[#E2E5EE] px-3.5 py-2 text-sm text-[#4A5163]">Cancel</button>
          <button disabled={!pendingFile || busy} onClick={runImport} className="rounded-lg bg-[#5B60D6] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? "Mengimpor…" : "Import"}
          </button>
        </div>
      </Dialog>
    </div>
  );
}

/* -------------------------- Daftar data sederhana ---------------------- */

function TeacherList({ data }: { data: AppData }) {
  return (
    <div>
      <h1 className="text-lg font-bold">Data Guru</h1>
      <Card className="mt-3 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#EEF0F6] text-left text-[10px] uppercase tracking-[0.1em] text-[#878D9E]">
              <th className="px-4 py-3 font-medium">Nama</th>
              <th className="px-4 py-3 font-medium">Mapel</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.teachers.map((t) => (
              <tr key={t.id} className="border-b border-[#F1F3F8] last:border-0">
                <td className="px-4 py-2.5 font-medium">{t.name}</td>
                <td className="px-4 py-2.5 text-[#6B7280]">{t.subject}</td>
                <td className="px-4 py-2.5">{t.status}</td>
              </tr>
            ))}
            {data.teachers.length === 0 && <tr><td colSpan={3} className="px-4 py-8 text-center text-xs text-[#6B7280]">Belum ada data guru.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function ClassList({ data }: { data: AppData }) {
  return (
    <div>
      <h1 className="text-lg font-bold">Kelas / Jurusan</h1>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {data.classes.map((c) => (
          <Card key={c.id} className="p-3.5">
            <p className="text-sm font-bold">{c.name}</p>
            <p className="text-[11px] text-[#6B7280]">{c.level} · {c.room} · kapasitas {c.capacity}</p>
            <p className="mt-1 text-[11px] text-[#878D9E]">{data.students.filter((s) => s.classId === c.id).length} siswa</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

function AlumniList({ data }: { data: AppData }) {
  const alumni = data.students.filter((s) => s.status === "Lulus");
  return (
    <div>
      <h1 className="text-lg font-bold">Alumni</h1>
      <Card className="mt-3 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#EEF0F6] text-left text-[10px] uppercase tracking-[0.1em] text-[#878D9E]">
              <th className="px-4 py-3 font-medium">Nama</th>
              <th className="px-4 py-3 font-medium">NIS</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {alumni.map((s) => (
              <tr key={s.id} className="border-b border-[#F1F3F8] last:border-0">
                <td className="px-4 py-2.5 font-medium">{s.name}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{s.nis}</td>
                <td className="px-4 py-2.5">{s.status}</td>
              </tr>
            ))}
            {alumni.length === 0 && <tr><td colSpan={3} className="px-4 py-8 text-center text-xs text-[#6B7280]">Belum ada alumni.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function AppFlow({ data }: { data: AppData }) {
  const steps = [
    "Administrator mengisi data guru, siswa, dan kelas.",
    "Guru menyusun paket soal di Bank Soal.",
    "Administrator membuat jadwal dan ruang ujian.",
    "Siswa masuk dengan NISN dan token ujian.",
    "Nilai dihitung otomatis dan dapat dilihat guru.",
  ];
  return (
    <div>
      <h1 className="text-lg font-bold">Alur Aplikasi</h1>
      <p className="text-xs text-[#6B7280]">Ringkasan langkah penggunaan E-Ujian.</p>
      <div className="mt-4 space-y-2">
        {steps.map((s, i) => (
          <Card key={s} className="flex items-center gap-3 p-4">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#EFF0FD] text-xs font-bold text-[#5B60D6]">{i + 1}</span>
            <p className="text-sm">{s}</p>
          </Card>
        ))}
      </div>
      <p className="mt-4 text-xs text-[#6B7280]">Data saat ini: {data.students.length} siswa · {data.teachers.length} guru · {data.exams.length} ujian.</p>
    </div>
  );
}

function GFormPage() {
  return (
    <div>
      <h1 className="text-lg font-bold">Ujian G-Form</h1>
      <Card className="mt-3 p-5">
        <div className="flex items-start gap-3">
          <IconBox><ClipboardList size={17} /></IconBox>
          <div>
            <p className="text-sm font-bold">Ujian lewat Google Form</p>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#6B7280]">
              Ujian G-Form dibuat dari aplikasi pengelola sekolah. Bagikan tautan formulir kepada siswa lewat pengumuman.
            </p>
            <a href="/admin.html#/e-ujian" className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#5B60D6] px-3 py-2 text-xs font-semibold text-white">
              Buka pengelola <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </Card>
    </div>
  );
}
