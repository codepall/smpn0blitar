import { useEffect, useMemo, useRef, useState } from "react";
import {
  LogOut, Clock, FileText, CheckCircle2, Play, BookOpen, Trophy, Plus,
  ArrowLeft, Timer, Lock, ShieldCheck, Users, Eye, EyeOff, AlertCircle, Trash2,
  Bell, Settings as GearIcon, ChevronLeft, ChevronRight, CheckSquare, Square,
} from "lucide-react";
import { seed } from "../data/seed";
import { auth } from "../firebase";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { subscribeAppData, saveAppData } from "../lib/appData";
import type { AppData, Exam, ExamQuestion, ExamResult, QuestionType, Student, UserAccount } from "../types";
import { dayOfDate, goHomeTime } from "../lib/bell";
import { examOpen } from "../lib/examTime";
import InsertBar from "../components/InsertBar";
import { RichText } from "../components/RichText";

const loadData = (): AppData => seed;

const letters = ["A", "B", "C", "D", "E"];

const shuffledOrder = (questionId: string, studentId: string, examId: string, n: number) => {
  const seedStr = examId + "|" + studentId + "|" + questionId;
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
const sameChoice = (a: string, b: string) =>
  a.split("|").filter(Boolean).sort().join("|") === b.split("|").filter(Boolean).sort().join("|");

const gradeAnswers = (questions: ExamQuestion[], answers: Record<string, string>) => {
  const total = questions.reduce((a, q) => a + q.points, 0);
  let earned = 0;
  questions.forEach((q) => {
    const given = (answers[q.id] ?? "").trim();
    if (!given) return;
    if (q.type === "PG Kompleks") { if (sameChoice(given, q.answer)) earned += q.points; return; }
    if (q.type === "Pilihan Ganda" || q.type === "Benar/Salah") { if (given === q.answer) earned += q.points; return; }
    if (q.type === "Isian Singkat") { if (given.toLowerCase() === q.answer.trim().toLowerCase()) earned += q.points; }
  });
  return { score: total ? Math.round((earned / total) * 100) : 0 };
};

const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const addMinutes = (time: string, minutes: number) => {
  const [h, m] = time.split(":").map(Number);
  const total = (h || 0) * 60 + (m || 0) + minutes;
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};
const longDate = (iso: string) =>
  iso ? new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "—";

const inputClass = "input";
const labelClass = "label";

const statusTone: Record<Exam["status"], string> = {
  Draft: "bg-white/[0.06] text-slate-300",
  Terjadwal: "bg-sky-500/12 text-sky-300",
  Berlangsung: "bg-amber-500/12 text-amber-300",
  Selesai: "bg-emerald-500/12 text-emerald-300",
};

export default function Portal() {
  const [data, setData] = useState<AppData>(loadData);
  const [sessionId, setSessionId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem("eujian-session");
    } catch {
      return null;
    }
  });
  const [session, setSession] = useState<UserAccount | null>(null);

  // Data sekolah hanya dibaca setelah pengguna masuk lewat Firebase Auth.
  const [uid, setUid] = useState<string | null>(null);
  const [loginName, setLoginName] = useState("");
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUid(u?.uid ?? null);
      if (!u) {
        setSession(null);
        setSessionId(null);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!uid) {
      setData(seed);
      return;
    }
    const unsub = subscribeAppData((next) => setData(next));
    return () => unsub();
  }, [uid]);

  // Setelah masuk, cocokkan akun dengan daftar pengguna sekolah.
  useEffect(() => {
    if (!uid || !loginName || data.users.length === 0) return;
    const name = loginName.toLowerCase();
    const user = data.users.find(
      (u) =>
        u.status === "Aktif" &&
        ((u.username ?? "").toLowerCase() === name || (u.email ?? "").toLowerCase() === name),
    );
    if (!user) {
      signOut(auth);
      setError("Akun ini belum terdaftar sebagai pengguna sekolah.");
      setLoginName("");
      return;
    }
    if (tab === "siswa" && user.role !== "Murid") {
      signOut(auth);
      setError("Akun ini bukan akun siswa. Pilih tab Guru.");
      setLoginName("");
      return;
    }
    if (tab === "guru" && user.role === "Murid") {
      signOut(auth);
      setError("Akun siswa harus masuk lewat tab Siswa.");
      setLoginName("");
      return;
    }
    if (user.role === "Murid" && !(user.services ?? ["E-Ujian"]).includes("E-Ujian")) {
      signOut(auth);
      setError("Akun ini tidak punya akses E-Ujian.");
      setLoginName("");
      return;
    }
    setSession(user);
    setSessionId(user.id);
    sessionStorage.setItem("eujian-session", user.id);
    persist({
      ...data,
      users: data.users.map((u) =>
        u.id === user.id ? { ...u, lastLogin: new Date().toISOString().slice(0, 16).replace("T", " ") } : u,
      ),
    });
    setLoginName("");
    setPassword("");
  }, [uid, loginName, data]);

  useEffect(() => {
    if (sessionId) {
      const u = data.users.find((u) => u.id === sessionId && u.status === "Aktif");
      setSession(u ?? null);
    } else {
      setSession(null);
    }
  }, [data, sessionId]);
  const [tab, setTab] = useState<"siswa" | "guru">("siswa");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const persist = (next: AppData) => {
    setData(next);
    saveAppData(next);
  };

  /** Masuk lewat Firebase Auth. Siswa memakai NIS, guru memakai email. */
  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const name = username.trim();
    if (!name || !password) return setError("Isi username dan kata sandi.");
    const email = name.includes("@") ? name.toLowerCase() : `${name.toLowerCase()}@murid.smpn0blitar.sch.id`;
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setLoginName(name);
      setUsername("");
    } catch {
      setError("Username atau kata sandi salah.");
    }
  };

  const logout = () => {
    sessionStorage.removeItem("eujian-session");
    setSessionId(null);
    setSession(null);
    signOut(auth).catch(() => {
      /* sesi lokal tetap dibersihkan */
    });
  };

  if (!session) {
    return (
      <div className="min-h-screen bg-ink-950 text-slate-200">
        <header className="border-b border-white/10 bg-ink-900/80 backdrop-blur">
          <div className="mx-auto max-w-6xl px-4 md:px-8 h-16 flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 grid place-items-center text-white font-bold">E</div>
            <div className="leading-tight">
              <p className="text-sm font-bold text-slate-50">E-Ujian · SMPN 0 Blitar</p>
              <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Portal Ujian Online</p>
            </div>
            <a href="/" className="ml-auto text-xs text-gold-300 hover:underline">Buka aplikasi sekolah</a>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 md:px-8 py-10 md:py-16 grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-500">Tahun Pelajaran {data.profile.academicYear}</p>
            <h1 className="text-3xl md:text-5xl font-bold text-slate-50 mt-3 leading-tight">
              Ujian sekolah jadi <span className="text-gold-300">mudah</span> dan <span className="text-gold-300">terukur</span>.
            </h1>
            <p className="text-sm md:text-base text-slate-400 mt-4 max-w-lg">
              Siswa masuk dengan NISN untuk mengerjakan ujian. Guru masuk untuk menginput soal dan melihat nilai siswa.
              Satu portal, dua peran.
            </p>
            <div className="mt-6 grid sm:grid-cols-3 gap-3 max-w-lg">
              {[
                { icon: FileText, title: "Bank soal", text: "Banyak tipe soal" },
                { icon: Timer, title: "Waktu ujian", text: "Timer otomatis" },
                { icon: Trophy, title: "Nilai", text: "Langsung terhitung" },
              ].map((f) => (
                <div key={f.title} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <f.icon size={16} className="text-gold-300" />
                  <p className="text-sm font-semibold text-slate-50 mt-2">{f.title}</p>
                  <p className="text-[11px] text-slate-500">{f.text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-6 md:p-8">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/[0.04] p-1 mb-5">
              {(["siswa", "guru"] as const).map((role) => (
                <button
                  key={role}
                  onClick={() => { setTab(role); setError(""); }}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    tab === role ? "bg-gold-500/15 text-gold-300 shadow" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {role === "siswa" ? "Masuk Siswa" : "Masuk Guru"}
                </button>
              ))}
            </div>

            <h2 className="text-xl font-bold text-slate-50">{tab === "siswa" ? "Login Siswa" : "Login Guru"}</h2>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              {tab === "siswa" ? "Pakai NISN 10 digit yang diawali 0111." : "Pakai username atau email akun guru."}
            </p>

            <form onSubmit={login} className="space-y-3">
              <label className="block">
                <span className={labelClass}>{tab === "siswa" ? "NISN" : "Username atau email"}</span>
                <input
                  className={inputClass}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={tab === "siswa" ? "0111261001" : "admin"}
                  autoComplete="username"
                />
              </label>
              <label className="block">
                <span className={labelClass}>Kata sandi</span>
                <div className="relative">
                  <input
                    className={`${inputClass} pr-11`}
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="12345678"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-200"
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              {error && (
                <p className="flex items-start gap-2 rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" /> {error}
                </p>
              )}

              <button type="submit" className="w-full rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 py-2.5 text-sm font-semibold text-white hover:brightness-110">
                Masuk
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const currentUser = data.users.find((u) => u.id === session.id) ?? session;
  if (currentUser.role === "Murid") {
    return <StudentPortal data={data} persist={persist} user={currentUser} logout={logout} />;
  }
  return <TeacherPortal data={data} persist={persist} user={currentUser} logout={logout} />;
}

/* ----------------------------- Siswa ----------------------------------- */

function StudentPortal({
  data, persist, user, logout,
}: {
  data: AppData;
  persist: (d: AppData) => void;
  user: UserAccount;
  logout: () => void;
}) {
  const student: Student | undefined = data.students.find((s) => s.id === user.studentId) ??
    data.students.find((s) => (user.classIds ?? []).includes(s.classId) && s.name === user.name);
  const className = data.classes.find((c) => c.id === student?.classId)?.name ?? "—";
  const [tokenInput, setTokenInput] = useState("");
  const enterByToken = () => {
    setError("");
    const found = data.exams.find((e) => e.token === tokenInput.trim().toUpperCase());
    if (!found) return setError("Token ujian tidak ditemukan.");
    if (!examOpen(found)) return setError("Ujian belum dibuka guru.");
    if (data.examQuestions.filter((q) => q.examId === found.id).length === 0) return setError("Soal ujian belum tersedia.");
    const done = results.find((r) => r.examId === found.id && r.status === "Selesai");
    if (done) return setLast({ title: found.title, score: done.score, passed: done.score >= (found.kkm ?? 75) });
    if (!window.confirm(`Masuk ujian ${found.title}?`)) return;
    startExam(found);
  };
  const results = data.examResults.filter((r) => r.studentId === student?.id);
  const [active, setActive] = useState<Exam | null>(null);
  const [tokenFor, setTokenFor] = useState<Exam | null>(null);
  const [token, setToken] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [remaining, setRemaining] = useState(0);
  const [last, setLast] = useState<{ title: string; score: number; passed: boolean } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setRemaining((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [active]);

  const questions = active ? data.examQuestions.filter((q) => q.examId === active.id) : [];

  const openExam = (exam: Exam) => {
    setError("");
    const done = results.find((r) => r.examId === exam.id && r.status === "Selesai");
    if (done) return setLast({ title: exam.title, score: done.score, passed: done.score >= (exam.kkm ?? 75) });
    if (!examOpen(exam)) return setError("Ujian belum dibuka guru.");
    if (data.examQuestions.filter((q) => q.examId === exam.id).length === 0) {
      return setError("Soal ujian belum tersedia.");
    }
    if (exam.token) {
      setTokenFor(exam);
      setToken("");
      return;
    }
    startExam(exam);
  };

  const startExam = (exam: Exam) => {
    setActive(exam);
    setAnswers({});
    setRemaining(exam.duration * 60);
    setTokenFor(null);
    setLast(null);
  };

  const confirmToken = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenFor) return;
    if (token.trim() !== tokenFor.token) return setError("Token ujian salah.");
    startExam(tokenFor);
  };

  const setAnswer = (id: string, value: string) => setAnswers((a) => ({ ...a, [id]: value }));
  const toggleComplex = (id: string, letter: string) => {
    const current = (answers[id] ?? "").split("|").filter(Boolean);
    setAnswer(id, (current.includes(letter) ? current.filter((l) => l !== letter) : [...current, letter]).sort().join("|"));
  };

  const submit = () => {
    if (!active || !student) return;
    if (!window.confirm("Kumpulkan jawaban ujian sekarang?")) return;
    const { score } = gradeAnswers(questions, answers);
    const existing = data.examResults.find((r) => r.examId === active.id && r.studentId === student.id);
    const result: ExamResult = {
      id: existing?.id ?? `er${Date.now()}`,
      examId: active.id,
      studentId: student.id,
      score,
      status: "Selesai",
      submittedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
      answers,
    };
    persist({
      ...data,
      examResults: [...data.examResults.filter((r) => r.id !== result.id), result],
    });
    setLast({ title: active.title, score, passed: score >= (active.kkm ?? 75) });
    setActive(null);
  };

  return (
    <div className="min-h-screen bg-ink-950 text-slate-200">
      <PortalHeader user={user} subtitle={`Siswa · ${className}`} logout={logout} />

      {active ? (
        <ExamTaker
          active={active}
          questions={questions}
          studentId={student?.id ?? ""}
          answers={answers}
          setAnswer={setAnswer}
          toggleComplex={toggleComplex}
          remaining={remaining}
          onSubmit={submit}
        />
      ) : (
        <main className="mx-auto max-w-5xl px-4 md:px-8 py-6">
          {last && (
            <div className={`card p-5 mb-5 ${last.passed ? "border-emerald-500/25" : "border-amber-500/25"}`}>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Hasil ujian</p>
              <p className="text-lg font-bold text-slate-50 mt-1">{last.title}</p>
              <p className="text-3xl font-bold mt-2 text-gold-300">{last.score}<span className="text-sm font-normal text-slate-500"> / 100</span></p>
              <p className="text-sm mt-1 text-slate-300">{last.passed ? "Selamat, nilai mencapai KKM." : "Nilai belum mencapai KKM. Ikuti remedial dari guru."}</p>
            </div>
          )}
          {error && (
            <p className="mb-4 flex items-start gap-2 rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              <AlertCircle size={14} className="mt-0.5 shrink-0" /> {error}
            </p>
          )}

          <h1 className="text-xl font-bold text-slate-50">Masuk ujian dengan token</h1>
          <p className="text-xs text-slate-400 mb-4">Ujian tidak ditampilkan. Masukkan token yang dibagikan guru untuk memulai.</p>
          <div className="card p-5 max-w-md">
            <label className="block">
              <span className="label">Token ujian</span>
              <input className={inputClass} value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} placeholder="3 huruf 3 angka" />
            </label>
            {error && <p className="text-xs text-rose-300 mt-2">{error}</p>}
            <button onClick={enterByToken} className="mt-3 w-full rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 py-2.5 text-sm font-semibold text-white">
              Masuk ujian
            </button>
          </div>

          <h2 className="text-sm font-bold text-slate-200 mt-8 mb-2">Riwayat nilai</h2>
          <div className="overflow-x-auto card">
            <table className="w-full text-sm min-w-[520px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/10">
                  <th className="px-4 py-3 font-medium">Ujian</th>
                  <th className="px-4 py-3 font-medium">Dikirim</th>
                  <th className="px-4 py-3 font-medium text-right">Nilai</th>
                </tr>
              </thead>
              <tbody>
                {results.filter((r) => r.status === "Selesai").map((r) => {
                  const exam = data.exams.find((e) => e.id === r.examId);
                  return (
                    <tr key={r.id} className="border-b border-white/[0.06] last:border-0">
                      <td className="px-4 py-3 text-slate-200">{exam?.title ?? "—"}</td>
                      <td className="px-4 py-3 text-xs text-slate-400">{r.submittedAt ?? "—"}</td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-50">{r.score}</td>
                    </tr>
                  );
                })}
                {results.filter((r) => r.status === "Selesai").length === 0 && (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-xs text-slate-400">Belum ada nilai.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </main>
      )}

      {tokenFor && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <div className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm" onClick={() => setTokenFor(null)} />
          <form onSubmit={confirmToken} className="relative w-full max-w-sm card p-6 shadow-xl">
            <div className="flex items-center gap-2 text-slate-50 font-semibold"><Lock size={16} className="text-gold-300" /> Token ujian</div>
            <p className="text-xs text-slate-400 mt-1 mb-3">{tokenFor.title}</p>
            <input className={inputClass} value={token} onChange={(e) => setToken(e.target.value)} placeholder="Token 3 huruf 3 angka" autoFocus />
            {error && <p className="text-xs text-rose-300 mt-2">{error}</p>}
            <div className="flex justify-end gap-2 mt-4">
              <button type="button" onClick={() => setTokenFor(null)} className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-300">Batal</button>
              <button type="submit" className="rounded-lg bg-gold-500/15 text-gold-300 px-4 py-2 text-sm font-semibold">Mulai</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ----------------------------- Guru ------------------------------------ */

function TeacherPortal({
  data, persist, user, logout,
}: {
  data: AppData;
  persist: (d: AppData) => void;
  user: UserAccount;
  logout: () => void;
}) {
  const teacher = data.teachers.find((t) => t.name === user.name || t.email === user.email);
  const myExams = useMemo(
    () => data.exams.filter((e) => (teacher ? e.teacherId === teacher.id : true) || user.role === "Admin"),
    [data.exams, teacher, user.role],
  );
  const [view, setView] = useState<"ujian" | "nilai">("ujian");
  const [examId, setExamId] = useState(myExams[0]?.id ?? "");
  const exam = data.exams.find((e) => e.id === examId) ?? myExams[0] ?? null;
  const [question, setQuestion] = useState<ExamQuestion | null>(null);
  const questionRef = useRef<HTMLTextAreaElement>(null);

  const questions = exam ? data.examQuestions.filter((q) => q.examId === exam.id) : [];
  const examClasses = exam ? (exam.classIds && exam.classIds.length ? exam.classIds : (exam.classId ? [exam.classId] : [])) : [];
  const students = exam ? data.students.filter((s) => (examClasses.length === 0 || examClasses.includes(s.classId)) && s.status === "Aktif") : [];
  const results = exam ? data.examResults.filter((r) => r.examId === exam.id) : [];

  const blankQuestion = (): ExamQuestion => ({
    id: "", examId: exam?.id ?? "", type: "Pilihan Ganda", text: "",
    options: ["", "", "", ""], answer: "A", points: 10, explanation: "",
  });

  const saveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question || !exam) return;
    if (!question.text.trim()) return;
    persist({
      ...data,
      examQuestions: [
        ...data.examQuestions.filter((q) => q.id !== question.id),
        { ...question, id: question.id || `eq${Date.now()}` },
      ],
    });
    setQuestion(null);
  };

  const saveScore = (studentId: string, raw: string) => {
    if (!exam) return;
    const score = Math.min(100, Math.max(0, Number(raw) || 0));
    const existing = data.examResults.find((r) => r.examId === exam.id && r.studentId === studentId);
    persist({
      ...data,
      examResults: [
        ...data.examResults.filter((r) => !(r.examId === exam.id && r.studentId === studentId)),
        {
          id: existing?.id ?? `er${Date.now()}`,
          examId: exam.id,
          studentId,
          score,
          status: "Selesai",
          submittedAt: existing?.submittedAt ?? new Date().toISOString().slice(0, 16).replace("T", " "),
        },
      ],
    });
  };

  const graded = results.filter((r) => r.status === "Selesai");
  const average = graded.length ? Math.round(graded.reduce((a, b) => a + b.score, 0) / graded.length) : 0;

  // Halaman khusus pembuatan soal, agar tidak tertutup tidak sengaja.
  if (question) {
    return (
      <div className="min-h-screen bg-ink-950 text-slate-200">
        <PortalHeader user={user} subtitle={teacher ? `Guru · ${teacher.subject}` : "Guru"} logout={logout} />
        <main className="mx-auto max-w-3xl px-4 md:px-8 py-6">
          <button
            onClick={() => {
              if (question.text.trim() && !window.confirm("Buang draft soal yang belum disimpan?")) return;
              setQuestion(null);
            }}
            className="mb-4 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200"
          >
            <ArrowLeft size={14} /> Kembali
          </button>
          <form onSubmit={saveQuestion} className="card p-6 space-y-3">
            <h3 className="text-lg font-bold text-slate-50">Tambah soal</h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={labelClass}>Tipe</span>
                <select className={inputClass} value={question.type} onChange={(e) => setQuestion({ ...question, type: e.target.value as QuestionType })}>
                  {(["Pilihan Ganda", "PG Kompleks", "Benar/Salah", "Isian Singkat", "Uraian"] as QuestionType[]).map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Poin</span>
                <input type="number" min={1} className={inputClass} value={question.points} onChange={(e) => setQuestion({ ...question, points: Number(e.target.value) })} />
              </label>
              <label className="block">
                <span className={labelClass}>Jenjang</span>
                <select className={inputClass} value={question.level ?? "Kelas 7"} onChange={(e) => setQuestion({ ...question, level: e.target.value as ExamQuestion["level"] })}>
                  <option value="Kelas 7">Kelas 7</option>
                  <option value="Kelas 8">Kelas 8</option>
                  <option value="Kelas 9">Kelas 9</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className={labelClass}>Teks soal</span>
              <textarea
                ref={questionRef}
                className={`${inputClass} min-h-[90px]`}
                value={question.text}
                onChange={(e) => setQuestion({ ...question, text: e.target.value })}
              />
            </label>
            <InsertBar textareaRef={questionRef} value={question.text} onChange={(text) => setQuestion({ ...question, text })} />
            <label className="block">
              <span className={labelClass}>Gambar soal (opsional)</span>
              <input type="file" accept="image/*" className={inputClass} onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setQuestion((prev) => (prev ? { ...prev, image: String(reader.result) } : prev));
                reader.readAsDataURL(file);
              }} />
              {question.image && (
                <div className="mt-2 flex items-center gap-2">
                  <img src={question.image} alt="Gambar soal" className="h-20 rounded-lg border border-white/10 object-contain" />
                  <button type="button" onClick={() => setQuestion((prev) => (prev ? { ...prev, image: undefined } : prev))} className="text-xs text-rose-300">Hapus</button>
                </div>
              )}
            </label>
            {(question.type === "Pilihan Ganda" || question.type === "PG Kompleks") && (
              <div className="space-y-2">
                <span className={labelClass}>Pilihan (kunci dipilih lewat huruf di bawah)</span>
                {question.options.map((opt, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQuestion({
                        ...question,
                        answer: question.type === "PG Kompleks"
                          ? (question.answer.split("|").includes(letters[i]) ? question.answer.split("|").filter((l) => l && l !== letters[i]).join("|") : [...question.answer.split("|").filter(Boolean), letters[i]].sort().join("|"))
                          : letters[i],
                      })}
                      className={`h-8 w-8 rounded-lg border text-xs font-semibold ${question.answer.split("|").includes(letters[i]) ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-white/10 text-slate-400"}`}
                    >
                      {letters[i]}
                    </button>
                    <input className={inputClass} value={opt} onChange={(e) => {
                      const options = [...question.options];
                      options[i] = e.target.value;
                      setQuestion({ ...question, options });
                    }} placeholder={`Pilihan ${letters[i]}`} />
                  </div>
                ))}
              </div>
            )}
            {(question.type === "Benar/Salah" || question.type === "Isian Singkat" || question.type === "Uraian") && (
              <label className="block">
                <span className={labelClass}>Kunci jawaban</span>
                <input className={inputClass} value={question.answer} onChange={(e) => setQuestion({ ...question, answer: e.target.value })} placeholder={question.type === "Benar/Salah" ? "Benar / Salah" : "Kunci"} />
              </label>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => {
                if (question.text.trim() && !window.confirm("Buang draft soal yang belum disimpan?")) return;
                setQuestion(null);
              }} className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-300">Batal</button>
              <button type="submit" className="rounded-lg bg-gold-500/15 text-gold-300 px-4 py-2 text-sm font-semibold">Simpan soal</button>
            </div>
          </form>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ink-950 text-slate-200">
      <PortalHeader user={user} subtitle={teacher ? `Guru · ${teacher.subject}` : "Guru"} logout={logout} />

      <main className="mx-auto max-w-6xl px-4 md:px-8 py-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          {[
            { l: "Ujian saya", v: myExams.length, icon: FileText },
            { l: "Soal tersusun", v: data.examQuestions.filter((q) => myExams.some((e) => e.id === q.examId)).length, icon: BookOpen },
            { l: "Sudah mengerjakan", v: graded.length, icon: Users },
            { l: "Rata-rata nilai", v: average || "—", icon: Trophy },
          ].map((s) => (
            <div key={s.l} className="card p-4">
              <div className="flex items-center justify-between text-slate-400">
                <p className="text-[10px] uppercase tracking-[0.14em]">{s.l}</p>
                <s.icon size={15} />
              </div>
              <p className="text-xl font-bold text-slate-50 mt-1.5">{s.v}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-col md:flex-row gap-3 md:items-center mb-4">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/[0.04] p-1 w-full md:w-64">
            {(["ujian", "nilai"] as const).map((v) => (
              <button key={v} onClick={() => setView(v)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${view === v ? "bg-gold-500/15 text-gold-300 shadow" : "text-slate-400"}`}>
                {v === "ujian" ? "Soal Ujian" : "Nilai Siswa"}
              </button>
            ))}
          </div>
          <select value={exam?.id ?? ""} onChange={(e) => setExamId(e.target.value)} className={`${inputClass} md:ml-auto md:w-96`}>
            {myExams.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
        </div>

        {!exam ? (
          <div className="card p-8 text-center text-sm text-slate-400">
            Belum ada ujian. Buat ujian dari aplikasi sekolah di halaman E-Ujian.
          </div>
        ) : view === "ujian" ? (
          <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
            <div className="card p-4 md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <div>
                  <h1 className="text-lg font-bold text-slate-50">{exam.title}</h1>
                  <p className="text-xs text-slate-400">{exam.subject} · {longDate(exam.date)} · token {exam.token}</p>
                </div>
                <button onClick={() => setQuestion(blankQuestion())} className="inline-flex items-center gap-1.5 rounded-lg bg-gold-500/15 text-gold-300 px-3 py-2 text-xs font-semibold">
                  <Plus size={14} /> Tambah soal
                </button>
              </div>
              <div className="space-y-2">
                {questions.map((q, i) => (
                  <div key={q.id} className="rounded-xl border border-white/10 p-3">
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1">
                      <span className="rounded-full bg-gold-500/10 px-2 py-0.5 font-semibold text-gold-300">Soal {i + 1}</span>
                      <span>{q.type}</span>
                      <span>· {q.points} poin</span>
                      <span className="text-emerald-300">Kunci: {q.answer || "—"}</span>
                    </div>
                    <p className="text-sm text-slate-200 whitespace-pre-wrap">{q.text}</p>
                    {q.options.length > 0 && (
                      <div className="mt-2 grid sm:grid-cols-2 gap-1">
                        {q.options.map((opt, oi) => (
                          <p key={oi} className="text-[11px] text-slate-400"><b>{letters[oi]}.</b> {opt}</p>
                        ))}
                      </div>
                    )}
                    <div className="mt-2 flex justify-end">
                      <button
                        onClick={() => { if (window.confirm("Hapus soal ini?")) persist({ ...data, examQuestions: data.examQuestions.filter((x) => x.id !== q.id) }); }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 text-rose-300 px-2.5 py-1 text-[11px] hover:bg-rose-500/10"
                      >
                        <Trash2 size={12} /> Hapus
                      </button>
                    </div>
                  </div>
                ))}
                {questions.length === 0 && <p className="py-8 text-center text-xs text-slate-400">Belum ada soal. Tambahkan soal pertama.</p>}
              </div>
            </div>

            <div className="card p-4">
              <p className="text-sm font-semibold text-slate-200">Petunjuk soal</p>
              <ul className="mt-2 space-y-1.5 text-[11px] text-slate-400 list-disc pl-4">
                <li>Pilih tipe soal: pilihan ganda, PG kompleks, benar/salah, isian, atau uraian.</li>
                <li>Kunci PG kompleks ditulis dengan tanda pipa, contoh A|C.</li>
                <li>Nilai otomatis dihitung saat siswa mengumpulkan jawaban.</li>
                <li>Uraian dinilai manual di tab Nilai Siswa.</li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10">
              <p className="text-sm font-semibold text-slate-200">{exam.title}</p>
              <p className="text-[11px] text-slate-400">{graded.length} dari {students.length} siswa sudah mengumpulkan · rata-rata {average || "—"} · KKM {exam.kkm ?? 75}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/10">
                    <th className="px-5 py-3 font-medium">Siswa</th>
                    <th className="px-4 py-3 font-medium">NISN</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Nilai</th>
                    <th className="px-4 py-3 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => {
                    const r = results.find((x) => x.studentId === s.id);
                    return (
                      <tr key={s.id} className="border-b border-white/[0.06] last:border-0">
                        <td className="px-5 py-2.5 text-slate-200">{s.name}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-400">{s.nisn ?? s.nis}</td>
                        <td className="px-4 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${r?.status === "Selesai" ? "bg-emerald-500/12 text-emerald-300" : "bg-white/[0.06] text-slate-400"}`}>
                            {r?.status ?? "Belum"}
                          </span>
                        </td>
                        <td className="px-5 py-2.5 text-right">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            defaultValue={r?.score || ""}
                            onBlur={(e) => e.target.value !== "" && saveScore(s.id, e.target.value)}
                            placeholder="—"
                            className="w-20 rounded-lg border border-white/10 bg-white/[0.02] px-2 py-1 text-center text-sm text-slate-200"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {r && (
                            <button
                              onClick={() => {
                                if (!window.confirm(`Hapus nilai ${s.name}? Siswa bisa mengerjakan ujian dari awal.`)) return;
                                persist({ ...data, examResults: data.examResults.filter((x) => !(x.examId === exam.id && x.studentId === s.id)) });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 text-rose-300 px-2.5 py-1 text-[11px] hover:bg-rose-500/10"
                            >
                              Hapus
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {students.length === 0 && <p className="px-5 py-8 text-center text-xs text-slate-400">Tidak ada siswa di kelas ini.</p>}
          </div>
        )}
      </main>
    </div>
  );
}

function ExamTaker({
  active, questions, studentId, answers, setAnswer, toggleComplex, remaining, onSubmit,
}: {
  active: Exam;
  questions: ExamQuestion[];
  studentId: string;
  answers: Record<string, string>;
  setAnswer: (id: string, value: string) => void;
  toggleComplex: (id: string, letter: string) => void;
  remaining: number;
  onSubmit: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const safeIndex = Math.min(index, Math.max(0, questions.length - 1));
  const q = questions[safeIndex];
  const given = q ? (answers[q.id] ?? "") : "";
  const order = q && active?.shuffleChoices ? shuffledOrder(q.id, studentId, active?.id ?? "", q.options.length) : (q?.options.map((_, i) => i) ?? []);

  const toggleMark = () => {
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(safeIndex)) next.delete(safeIndex);
      else next.add(safeIndex);
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-ink-950 text-slate-200">
      {/* Bilah atas */}
      <header className="sticky top-0 z-30 h-12 border-b border-white/10 bg-ink-900/90 backdrop-blur">
        <div className="mx-auto max-w-6xl h-full px-4 flex items-center justify-end gap-3">
          <button className="text-slate-400 hover:text-slate-200" aria-label="Notifikasi"><Bell size={18} /></button>
          <button className="text-slate-400 hover:text-slate-200" aria-label="Pengaturan"><GearIcon size={18} /></button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 md:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[3fr_1fr] gap-4">
          {/* Panel kiri */}
          <div className="card p-5 md:p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Soal no.</span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-sm font-semibold text-slate-100">{safeIndex + 1}</span>
              </div>
              <div className="flex items-stretch rounded-lg overflow-hidden border border-amber-500/30">
                <span className="px-3 py-1.5 text-[11px] font-semibold bg-amber-500/10 text-amber-300">Sisa waktu</span>
                <span className="px-3 py-1.5 text-sm font-semibold tabular-nums text-amber-200 bg-amber-500/5">{fmtTime(remaining)}</span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 min-h-[220px]">
              <p className="text-sm text-slate-200 whitespace-pre-wrap"><RichText text={q?.text ?? ""} /></p>
              {q?.image && <img src={q.image} alt="Gambar soal" className="mt-3 max-h-48 rounded-lg border border-white/10 object-contain" />}
              <div className="my-3 border-t border-white/[0.06]" />
              {q?.type === "Pilihan Ganda" && (
                <div className="space-y-2">
                  {order.map((origIdx, displayIdx) => (
                    <label key={displayIdx} className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        checked={given === letters[origIdx]}
                        onChange={() => setAnswer(q.id, letters[origIdx])}
                        className="mt-1 h-4 w-4 accent-gold-500"
                      />
                      <span className="text-sm text-slate-200">
                        <RichText text={q.options[origIdx]} />
                        {q.optionImages?.[origIdx] && <img src={q.optionImages[origIdx]} alt="" className="mt-1 max-h-24 rounded border border-white/10 object-contain" />}
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {q?.type === "PG Kompleks" && (
                <div className="space-y-2">
                  {order.map((origIdx, displayIdx) => {
                    const on = given.split("|").includes(letters[origIdx]);
                    return (
                      <label key={displayIdx} className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => toggleComplex(q.id, letters[origIdx])}
                          className="mt-1 h-4 w-4 accent-gold-500"
                        />
                        <span className="text-sm text-slate-200">
                          <RichText text={q.options[origIdx]} />
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
              {q?.type === "Benar/Salah" && (
                <div className="space-y-2">
                  {["Benar", "Salah"].map((v) => (
                    <label key={v} className="flex items-center gap-3 cursor-pointer">
                      <input type="radio" name={`q-${q.id}`} checked={given === v} onChange={() => setAnswer(q.id, v)} className="h-4 w-4 accent-gold-500" />
                      <span className="text-sm text-slate-200">{v}</span>
                    </label>
                  ))}
                </div>
              )}
              {q?.type === "Isian Singkat" && (
                <input className={`${inputClass} mt-2`} value={given} onChange={(e) => setAnswer(q.id, e.target.value)} placeholder="Tulis jawaban singkat…" />
              )}
              {q?.type === "Uraian" && (
                <textarea className={`${inputClass} mt-2 min-h-[100px]`} value={given} onChange={(e) => setAnswer(q.id, e.target.value)} placeholder="Tulis jawaban uraian…" />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                disabled={safeIndex === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs sm:text-sm text-slate-300 disabled:opacity-40"
              >
                <ChevronLeft size={14} /> Soal Sebelumnya
              </button>
              <button
                onClick={toggleMark}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs sm:text-sm ${marked.has(safeIndex) ? "border-amber-500/40 bg-amber-500/10 text-amber-300" : "border-white/10 text-slate-300"}`}
              >
                {marked.has(safeIndex) ? <CheckSquare size={16} /> : <Square size={16} />} Ragu-Ragu
              </button>
              <button
                onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
                disabled={safeIndex === questions.length - 1}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs sm:text-sm text-slate-300 disabled:opacity-40"
              >
                Soal Selanjutnya <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {/* Panel kanan */}
          <div className="card p-4 shadow-lg">
            <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500 font-semibold mb-2">Nomor soal</p>
            <div className="border-t border-white/[0.06] mb-3" />
            <div className="grid grid-cols-3 gap-1.5">
              {questions.map((_, i) => {
                const answered = Boolean(answers[questions[i].id]);
                const isMarked = marked.has(i);
                const filled = answered || isMarked;
                return (
                  <button
                    key={i}
                    onClick={() => setIndex(i)}
                    className={`h-9 rounded-lg text-sm font-medium transition ${filled ? "bg-gold-500 text-ink-950 border-0" : "border border-white/10 text-slate-300 bg-transparent"}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.06]">
              <button onClick={onSubmit} className="w-full rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 py-2.5 text-sm font-semibold text-white">
                Kumpulkan jawaban
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function PortalHeader({ user, subtitle, logout }: { user: UserAccount; subtitle: string; logout: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-ink-900/90 backdrop-blur">
      <div className="mx-auto max-w-6xl px-4 md:px-8 h-16 flex items-center gap-3">
        <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 grid place-items-center text-white font-bold">E</div>
        <div className="leading-tight min-w-0">
          <p className="text-sm font-bold text-slate-50 truncate">E-Ujian · SMPN 0 Blitar</p>
          <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500 truncate">{subtitle}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5">
            <ShieldCheck size={14} className="text-emerald-300" />
            <span className="text-xs text-slate-200">{user.name}</span>
          </div>
          <button onClick={logout} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/[0.05]">
            <LogOut size={13} /> Keluar
          </button>
        </div>
      </div>
    </header>
  );
}