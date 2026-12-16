import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type MouseEvent } from "react";
import {
  ArrowLeft, ArrowRight, BookOpenCheck, Building2, CheckSquare, ChevronLeft, ChevronRight,
  Eye, EyeOff, FileText, GraduationCap, Headphones, Lock, LockKeyhole, ShieldCheck,
  Square, Timer, Trophy, UserRound, Users, UserX, Bell, Settings as GearIcon,
} from "lucide-react";
import { portalAuth as auth } from "./firebasePortal";
import { EmailAuthProvider, onAuthStateChanged, reauthenticateWithCredential, signInWithEmailAndPassword, signOut, updatePassword } from "firebase/auth";
import { subscribeAppData, saveAppData } from "../lib/appData";
import { confirmDialog } from "../lib/dialog";
import { examMatchesStudent, examOpen, examRemainingSeconds, examResultBlocked, examStatusNow, examTokenVisible, isExamBrowser, jakartaNow, shuffledQuestions } from "../lib/examTime";
import { finalizeExpiredExamResults, formatJakartaDateTime, gradeAnswers } from "../lib/examResult";
import { seed } from "../data/seed";
import { RichText } from "../components/RichText";
import type { AppData, Exam, ExamQuestion, ExamResult, Student, UserAccount } from "../types";
import { Dialog } from "./kit";
import Workspace from "./Workspace";

export type Role = "admin" | "guru" | "siswa";

const ROLE_KEY = "eujian-role";
const SESSION_KEY = "eujian-session";
const ACTIVE_EXAM_KEY = "eujian-active-exam";
const STUDENT_DOMAIN = "@murid.smpn0blitar.sch.id";
const STAFF_DOMAIN = "@smpn0blitar.sch.id";
const DEVICE_KEY = "eujian-device-id";
const letters = ["A", "B", "C", "D", "E"];

/** Id perangkat stabil per browser untuk proteksi single-device login. */
const getDeviceId = () => {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = `dev-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return "dev-tanpa-penyimpanan";
  }
};

const roleTitle: Record<Role, string> = { admin: "Admin Login", guru: "Guru Login", siswa: "Siswa Login" };
const roleName: Record<Role, string> = { admin: "Admin", guru: "Guru", siswa: "Siswa" };

const shuffledOrder = (questionId: string, studentId: string, examId: string, n: number) => {
  const seedStr = examId + "|" + studentId + "|" + questionId;
  let s = 0;
  for (let i = 0; i < seedStr.length; i++) s = (s * 31 + seedStr.charCodeAt(i)) >>> 0;
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
const fmtClock = (s: number) =>
  `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const longDate = (iso: string) =>
  iso ? new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "—";

export default function Portal() {
  const [data, setData] = useState<AppData>(seed);
  const [uid, setUid] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [stage, setStage] = useState<"landing" | "login">("landing");
  const [role, setRole] = useState<Role>(() => (sessionStorage.getItem(ROLE_KEY) as Role) || "siswa");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [, setClock] = useState(0);
  const dataRef = useRef(data);
  dataRef.current = data;

  // Jangan biarkan pilihan akses lama membuat akun yang salah langsung keluar.
  useEffect(() => {
    const timer = setInterval(() => setClock((n) => n + 1), 5000);
    return () => clearInterval(timer);
  }, []);

  // Data sekolah hanya dibaca setelah pengguna masuk lewat Firebase Auth.
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUid(u?.uid ?? null);
      setAuthLoading(false);
      if (!u) {
        setUser(null);
        setData(seed);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!uid) return;
    const unsub = subscribeAppData((next) => {
      // Data apa pun yang masuk langsung dirapikan: ujian yang batas waktunya
      // lewat harus sudah terkumpul tanpa menunggu siswa membuka ujiannya lagi.
      const fixed = finalizeExpiredExamResults(next);
      if (fixed.changed) {
        setData(fixed.data);
        saveAppData(fixed.data);
      } else {
        setData(next);
      }
    });
    return () => unsub();
  }, [uid]);

  // Status ujian mengikuti jam WIB; jawaban yang lewat batas waktu dikumpulkan
  // otomatis. Bagian status ujian disimpan oleh akun pengelola.
  useEffect(() => {
    if (!user) return;
    const sync = () => {
      const now = jakartaNow();
      const d = dataRef.current;
      let exams = d.exams;
      let changedExams = false;
      if (user.role !== "Murid") {
        exams = d.exams.map((e) => {
          if (e.archived) return e;
          const status = examStatusNow(e, now);
          if (status === e.status) return e;
          changedExams = true;
          return { ...e, status };
        });
      }
      const base = changedExams ? { ...d, exams } : d;
      const fixed = finalizeExpiredExamResults(base);
      if (fixed.changed || changedExams) persist(fixed.changed ? fixed.data : base);
    };
    sync();
    const timer = setInterval(sync, 5000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Cocokkan akun Firebase dengan daftar pengguna sekolah.
  useEffect(() => {
    if (!uid) return;
    if (data.users.length === 0) return;
    const email = (auth.currentUser?.email ?? "").toLowerCase();
    const local = email.split("@")[0];
    const candidates = data.users.filter((u) =>
      u.id === uid ||
      (u.email ?? "").toLowerCase() === email ||
      (u.username ?? "").toLowerCase() === email ||
      (u.username ?? "").toLowerCase() === local,
    );
    // Pilih catatan yang perannya cocok dengan halaman login yang dipilih.
    const roleMatches = (u: UserAccount) => (role === "siswa" ? u.role === "Murid" : u.role !== "Murid");
    const found = candidates.find(roleMatches) ?? candidates[0];
    if (!found) {
      setError("Akun ini belum terdaftar sebagai pengguna sekolah.");
      signOut(auth);
      return;
    }
    if (found.status !== "Aktif") {
      setError("Akun ini nonaktif. Hubungi administrator.");
      signOut(auth);
      return;
    }
    if (role === "siswa" && found.role !== "Murid") {
      setError("Akun ini bukan akun siswa. Pilih akses Guru.");
      signOut(auth);
      return;
    }
    if (role === "admin" && found.role !== "Admin") {
      setError("Akun ini bukan administrator.");
      signOut(auth);
      return;
    }
    if (role === "guru" && (found.role === "Murid" || found.role === "Admin")) {
      setError("Akun ini bukan akun guru.");
      signOut(auth);
      return;
    }
    if (found.role === "Murid" && !(found.services ?? ["E-Ujian"]).includes("E-Ujian")) {
      setError("Akun ini tidak punya akses E-Ujian.");
      signOut(auth);
      return;
    }
    const deviceId = getDeviceId();
    const sessionId = `session-${found.id}`;
    const session = dataRef.current.examResults.find((r) => r.id === sessionId);
    if (!session || session.deviceId !== deviceId) {
      // Login baru mengambil alih sesi; perangkat lama otomatis dikeluarkan oleh efek pemantau di StudentPortal.
      // Disimpan di examResults karena aturan Firestore mengizinkan siswa menulis bagian itu.
      const claim: ExamResult = {
        id: sessionId,
        examId: "__device_session__",
        studentId: found.studentId ?? found.id,
        score: 0,
        status: "Selesai",
        submittedAt: null,
        answers: {},
        deviceId,
        deviceAt: new Date().toISOString(),
      };
      persist({
        ...dataRef.current,
        examResults: [...dataRef.current.examResults.filter((r) => r.id !== sessionId), claim],
      });
    }
    setUser(found);
    sessionStorage.setItem(SESSION_KEY, found.id);
    sessionStorage.setItem(ROLE_KEY, role);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, data.users, role]);

  const chooseRole = (next: Role) => {
    setRole(next);
    setError("");
    setUsername("");
    setPassword("");
    setStage("login");
  };

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const name = username.trim();
    if (!name || !password) return setError("Isi username dan kata sandi.");
    const email = name.includes("@")
      ? name.toLowerCase()
      : `${name.toLowerCase()}${role === "siswa" ? STUDENT_DOMAIN : STAFF_DOMAIN}`;
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setUsername("");
      setPassword("");
    } catch {
      setError("Username atau kata sandi salah.");
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    void (async () => {
      if (!(await confirmDialog({ title: "Keluar dari portal E-Ujian?", confirmLabel: "Keluar", tone: "danger" }))) return;
      const deviceId = getDeviceId();
      const sessionId = `session-${user?.id}`;
      const session = dataRef.current.examResults.find((r) => r.id === sessionId);
      if (session?.deviceId === deviceId) {
        persist({ ...dataRef.current, examResults: dataRef.current.examResults.filter((r) => r.id !== sessionId) });
      }
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(ROLE_KEY);
      sessionStorage.removeItem(ACTIVE_EXAM_KEY);
      setUser(null);
      setStage("landing");
      signOut(auth).catch(() => {
        /* sesi lokal tetap dibersihkan */
      });
    })();
  };

  const persist = (next: AppData) => {
    setData(next);
    saveAppData(next);
  };

  if (authLoading) {
    return <div className="min-h-screen grid place-items-center bg-[#F4F5FB] text-sm text-[#6B7280]">Memuat…</div>;
  }

  if (!user) {
    return stage === "landing" ? (
      <AccessLanding profile={data.profile} onPick={chooseRole} />
    ) : (
      <LoginForm
        role={role}
        schoolName={data.profile.name}
        username={username}
        password={password}
        showPassword={showPassword}
        busy={busy}
        error={error}
        setUsername={setUsername}
        setPassword={setPassword}
        setShowPassword={setShowPassword}
        onSubmit={login}
        onBack={() => { setStage("landing"); setError(""); }}
      />
    );
  }

  if (user.role === "Murid") {
    return <StudentPortal data={data} persist={persist} user={user} logout={logout} setError={setError} />;
  }

  return (
    <Workspace
      data={data}
      persist={persist}
      user={user}
      role={role === "admin" ? "admin" : "guru"}
      logout={logout}
    />
  );
}

/* ------------------------- Halaman pilih akses ------------------------- */

function AccessLanding({ profile, onPick }: { profile: AppData["profile"]; onPick: (r: Role) => void }) {
  const roles: { key: Role; title: string; desc: string; icon: typeof ShieldCheck }[] = [
    { key: "admin", title: "Admin", desc: "Kelola sistem, pengguna & pengaturan", icon: ShieldCheck },
    { key: "guru", title: "Guru / Dosen", desc: "Kelola materi, ujian & nilai siswa", icon: GraduationCap },
    { key: "siswa", title: "Siswa / Mahasiswa", desc: "Akses pembelajaran, tugas & ujian CBT", icon: Users },
  ];

  return (
    <div className="min-h-screen bg-[#F4F5FB]">
      <div className="mx-auto grid min-h-screen w-full max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-2">
        <div className="mx-auto w-full max-w-md">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#7378E0] to-[#464CB9] text-lg font-bold text-white shadow-lg shadow-indigo-200">
            S0
          </div>
          <div className="mt-4 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-[#171A2B]">Portal E-Learning</h1>
            <p className="mt-1 text-sm font-medium text-[#5B60D6]">{profile.name}</p>
            <p className="mx-auto mt-3 max-w-sm text-xs leading-relaxed text-[#6B7280]">
              Pilih halaman login sesuai status Anda. Gunakan akun yang diberikan administrator sekolah.
            </p>
          </div>

          <p className="mt-7 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#878D9E]">Akses Login</p>
          <div className="mt-2.5 space-y-2.5">
            {roles.map((r) => (
              <button
                key={r.key}
                onClick={() => onPick(r.key)}
                className="group flex w-full items-center gap-3 rounded-2xl border border-[#E2E5EE] bg-white px-3.5 py-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#B9BCF0] hover:shadow-md"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EFF0FD] text-[#5B60D6]">
                  <r.icon size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-[#171A2B]">{r.title}</span>
                  <span className="block text-[11px] text-[#6B7280]">{r.desc}</span>
                </span>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[#D9DCEC] text-[#5B60D6] transition group-hover:bg-[#5B60D6] group-hover:text-white">
                  <ArrowRight size={13} />
                </span>
              </button>
            ))}
          </div>

          <p className="mt-8 text-center text-[11px] text-[#9AA0AF]">© 2026 {profile.name} · E-Ujian</p>
        </div>

        <div className="relative hidden min-h-[520px] place-items-center overflow-hidden lg:grid">
          <div className="absolute h-[420px] w-[420px] rounded-full bg-[#E7E8FB]" />
          <div className="absolute h-[300px] w-[300px] rounded-full border border-[#D9DBF4]" />
          <div className="relative w-[236px] rounded-[34px] border-[7px] border-[#171A2B] bg-white p-4 shadow-2xl">
            <div className="mx-auto mb-5 h-1.5 w-16 rounded-full bg-[#E2E5EE]" />
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#EFF0FD] text-[#5B60D6]">
              <UserRound size={28} />
            </div>
            <div className="mt-5 space-y-3 rounded-xl bg-[#F7F8FC] p-3">
              <div>
                <div className="h-1.5 w-10 rounded bg-[#D9DCEC]" />
                <div className="mt-1.5 h-6 rounded-md border border-[#E2E5EE] bg-white" />
              </div>
              <div>
                <div className="h-1.5 w-14 rounded bg-[#D9DCEC]" />
                <div className="mt-1.5 h-6 rounded-md border border-[#E2E5EE] bg-white" />
              </div>
              <div className="h-7 rounded-md bg-[#5B60D6]" />
            </div>
            <div className="mx-auto mt-4 h-1 w-12 rounded-full bg-[#E2E5EE]" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Form login ----------------------------- */

function LoginForm({
  role, schoolName, username, password, showPassword, busy, error,
  setUsername, setPassword, setShowPassword, onSubmit, onBack,
}: {
  role: Role;
  schoolName: string;
  username: string;
  password: string;
  showPassword: boolean;
  busy: boolean;
  error: string;
  setUsername: (v: string) => void;
  setPassword: (v: string) => void;
  setShowPassword: (v: boolean) => void;
  onSubmit: (e: React.FormEvent) => void;
  onBack: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#F4F5FB] px-5 py-10">
      <div className="mx-auto w-full max-w-sm">
        <div className="text-center">
          <p className="text-xl font-bold text-[#171A2B]">{roleTitle[role]}</p>
          <p className="mt-1 text-xs text-[#6B7280]">{schoolName}</p>
        </div>

        <div className="mt-5 rounded-xl border border-[#E2E5EE] bg-[#EFF1F8] px-3.5 py-3 text-[11px] leading-relaxed text-[#4A5163]">
          Masuk memakai {role === "siswa" ? "NISN" : "email"} dan kata sandi akun Anda.{" "}
          <span className="font-semibold text-[#4A4FB5] underline decoration-[#B9BCF0] underline-offset-2">
            Panduan reset kata sandi
          </span>
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-5">
          <label className="block">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#878D9E]">
              {role === "siswa" ? "NISN / Username" : "Username / Email"}
            </span>
            <div className="mt-1 flex items-center gap-2 border-b border-[#D9DCEC] pb-2 focus-within:border-[#5B60D6]">
              <UserRound size={16} className="shrink-0 text-[#878D9E]" />
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                className="w-full bg-transparent text-sm text-[#171A2B] outline-none"
              />
            </div>
          </label>

          <label className="block">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#878D9E]">Password</span>
            <div className="mt-1 flex items-center gap-2 border-b border-[#D9DCEC] pb-2 focus-within:border-[#5B60D6]">
              <Lock size={15} className="shrink-0 text-[#878D9E]" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full bg-transparent text-sm text-[#171A2B] outline-none"
              />
            </div>
          </label>

          {error && <p className="rounded-lg bg-[#FDECEF] px-3 py-2 text-[11px] text-[#BE123C]">{error}</p>}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="flex items-center gap-2 text-xs text-[#6B7280]"
            >
              <span className={`relative h-5 w-9 rounded-full transition ${showPassword ? "bg-[#5B60D6]" : "bg-[#D9DCEC]"}`}>
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${showPassword ? "left-[18px]" : "left-0.5"}`} />
              </span>
              Show Password
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#5B60D6] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#464CB9] disabled:opacity-60"
            >
              {busy ? "Memproses…" : "Log In"}
            </button>
          </div>
        </form>

        <button onClick={onBack} className="mt-7 inline-flex items-center gap-1.5 text-xs text-[#6B7280] hover:text-[#5B60D6]">
          <ArrowLeft size={14} /> Back to Home page
        </button>
      </div>
    </div>
  );
}

/* ------------------------------- Siswa --------------------------------- */

function StudentPortal({
  data, persist, user, logout, setError: setLoginError,
}: {
  data: AppData;
  persist: (d: AppData) => void;
  user: UserAccount;
  logout: () => void;
  setError: (v: string) => void;
}) {
  const student: Student | undefined = data.students.find((s) => s.id === user.studentId) ??
    data.students.find((s) => s.name === user.name);
  const className = data.classes.find((c) => c.id === student?.classId)?.name ?? "—";
  // Ujian yang diarsipkan diperlakukan seperti dihapus: tidak tampil di portal.
  // Ujian juga disembunyikan bila kelas/jenjang siswa tidak sesuai peserta ujian.
  const visibleExams = useMemo(
    () => data.exams.filter((e) => !e.archived && examMatchesStudent(e, student, data.classes)),
    [data.exams, student, data.classes],
  );
  const visibleExamIds = useMemo(() => new Set(visibleExams.map((e) => e.id)), [visibleExams]);
  const results = useMemo(
    () => data.examResults.filter((r) => r.studentId === student?.id && visibleExamIds.has(r.examId)),
    [data.examResults, student?.id, visibleExamIds],
  );
  const [tokenInput, setTokenInput] = useState("");
  const [enteredExamIds, setEnteredExamIds] = useState<string[]>([]);
  const finishedExamIds = useMemo(
    () => new Set(results.filter((r) => r.status === "Selesai").map((r) => r.examId)),
    [results],
  );
  const listedExamIds = useMemo(
    () => Array.from(new Set([...enteredExamIds, ...results.filter((r) => r.status === "Mengerjakan").map((r) => r.examId)]))
      .filter((id) => visibleExamIds.has(id) && !finishedExamIds.has(id)),
    [enteredExamIds, results, visibleExamIds, finishedExamIds],
  );
  const [tokenFor, setTokenFor] = useState<Exam | null>(null);
  const [token, setToken] = useState("");
  const [active, setActive] = useState<Exam | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [remaining, setRemaining] = useState(0);
  const [last, setLast] = useState<{ title: string; score: number; passed: boolean; showScore: boolean } | null>(null);
  const resumedRef = useRef(false);
  const dataRef = useRef(data);
  dataRef.current = data;
  const startedAtRef = useRef<string | null>(null);
  const [error, setError] = useState("");
  const finishingRef = useRef(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileDone, setProfileDone] = useState("");

  // Perangkat lain yang mengambil alih akun langsung dikeluarkan dari sesi ini.
  const loginSession = data.examResults.find((r) => r.id === `session-${user.id}`);
  useEffect(() => {
    const deviceId = getDeviceId();
    if (loginSession?.deviceId && loginSession.deviceId !== deviceId) {
      setLoginError("Akun ini baru saja masuk di perangkat lain. Sesi di perangkat ini ditutup.");
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(ROLE_KEY);
      sessionStorage.removeItem(ACTIVE_EXAM_KEY);
      signOut(auth).catch(() => {});
    }
  }, [loginSession?.deviceId, setLoginError]);

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError("");
    setProfileDone("");
    if (newPassword.trim().length < 6) return setProfileError("Kata sandi baru minimal 6 karakter.");
    if (!currentPassword) return setProfileError("Isi kata sandi saat ini.");
    setProfileBusy(true);
    try {
      const email = (user.email || `${user.username ?? ""}${STUDENT_DOMAIN}`).toLowerCase();
      const credential = auth.currentUser;
      if (!credential) throw new Error("not-logged-in");
      await reauthenticateWithCredential(credential, EmailAuthProvider.credential(email, currentPassword));
      await updatePassword(credential, newPassword.trim());
      persist({
        ...data,
        users: data.users.map((u) => (u.id === user.id ? { ...u, password: newPassword.trim() } : u)),
      });
      setCurrentPassword("");
      setNewPassword("");
      setProfileDone("Kata sandi berhasil diperbarui.");
    } catch (err: any) {
      const code = String(err?.code ?? "");
      setProfileError(
        code.includes("wrong-password") || code.includes("invalid-credential")
          ? "Kata sandi saat ini salah."
          : "Gagal memperbarui kata sandi. Coba keluar lalu masuk kembali.",
      );
    } finally {
      setProfileBusy(false);
    }
  };

  const examBrowserAllowed = (exam: Exam) => {
    if (!exam.examBrowserOnly || isExamBrowser()) return true;
    setError("Ujian ini wajib dibuka melalui aplikasi Exam Browser (Android/iOS/Safe Exam Browser). Keluar lalu masuk kembali dari aplikasi tersebut.");
    return false;
  };

  useEffect(() => {
    if (!active) return;
    const tick = () => {
      if (!startedAtRef.current) return;
      setRemaining(examRemainingSeconds(active, startedAtRef.current));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [active]);

  useEffect(() => {
    if (active && remaining === 0) void finish(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, active]);

  // Hasil yang sudah dikumpulkan otomatis (batas waktu lewat) langsung menutup layar ujian.
  useEffect(() => {
    if (!active || !student) return;
    const done = data.examResults.find(
      (r) => r.examId === active.id && r.studentId === student.id && r.status === "Selesai",
    );
    if (!done) return;
    setLast({ title: active.title, score: done.score, passed: done.score >= (active.kkm ?? 75), showScore: active.showResult !== false });
    setActive(null);
    startedAtRef.current = null;
    finishingRef.current = false;
    sessionStorage.removeItem(ACTIVE_EXAM_KEY);
  }, [data.examResults, active, student]);

  // Ujian yang diarsipkan atau dihapus saat dikerjakan langsung ditutup.
  useEffect(() => {
    if (!active) return;
    const exam = data.exams.find((e) => e.id === active.id);
    if (exam && !exam.archived) return;
    setActive(null);
    startedAtRef.current = null;
    sessionStorage.removeItem(ACTIVE_EXAM_KEY);
  }, [data.exams, active]);

  const questions = active
    ? shuffledQuestions(data.examQuestions.filter((q) => q.examId === active.id), active.id, student?.id ?? "", active.shuffle !== false)
    : [];
  const activeResult = active && student
    ? data.examResults.find((r) => r.examId === active.id && r.studentId === student.id && r.status === "Mengerjakan")
    : undefined;

  // Catat setiap kejadian keluar-masuk layar ujian saat mode anti-curang aktif.
  const recordExitIncident = (type: string) => {
    const latestData = dataRef.current;
    if (!active || !student || !active.antiCheat) return;
    const latestResult = latestData.examResults.find(
      (r) => r.examId === active.id && r.studentId === student.id && r.status === "Mengerjakan",
    );
    if (!latestResult || examResultBlocked(latestResult, active.maxExits)) return;
    const exitCount = (latestResult.exitCount ?? 0) + 1;
    const blocked = examResultBlocked({ exitCount, extraLimit: latestResult.extraLimit }, active.maxExits);
    const updated: ExamResult = {
      ...latestResult,
      exitCount,
      blocked,
      activityLog: [...(latestResult.activityLog ?? []), { type, at: formatJakartaDateTime() }].slice(-100),
    };
    dataRef.current = { ...latestData, examResults: [...latestData.examResults.filter((r) => r.id !== latestResult.id), updated] };
    persist(dataRef.current);
  };

  // Jika sesi ujian masih berjalan (mis. setelah refresh atau login ulang),
  // lanjutkan pengerjaan tanpa menghapus jawaban yang sudah tersimpan.
  useEffect(() => {
    if (active) return;
    if (!student) return;
    // Hanya pulihkan otomatis setelah refresh; setelah login ulang (marker hilang)
    // siswa melanjutkan lewat tombol "Mulai Mengerjakan" di daftar ujian.
    // Cari hasil yang sesuai dengan ujian yang terakhir dibuka di tab ini, karena
    // siswa bisa punya lebih dari satu ujian berstatus Mengerjakan.
    const marker = sessionStorage.getItem(ACTIVE_EXAM_KEY);
    if (!marker) return;
    const inProgress = data.examResults.find(
      (r) => r.studentId === student.id && r.status === "Mengerjakan" && r.examId === marker && visibleExamIds.has(r.examId),
    );
    if (!inProgress) return;
    const exam = visibleExams.find((e) => e.id === inProgress.examId);
    if (!exam) return;
    if (!data.examQuestions.some((q) => q.examId === exam.id)) return;
    finishingRef.current = false;
    setActive(exam);
    setAnswers(inProgress.answers ?? {});
    const startedAt = inProgress.startedAt ?? new Date().toISOString();
    startedAtRef.current = startedAt;
    setRemaining(examRemainingSeconds(exam, startedAt));
    setTokenFor(null);
    setLast(null);
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, student, active]);

  const startExam = (exam: Exam) => {
    if (!examBrowserAllowed(exam)) return;
    finishingRef.current = false;
    const existing = data.examResults.find((r) => r.examId === exam.id && r.studentId === student?.id && r.status === "Mengerjakan");
    const startedAt = existing?.startedAt ?? new Date().toISOString();
    const result: ExamResult = existing
      ? { ...existing, startedAt }
      : {
          id: `er${Date.now()}`,
          examId: exam.id,
          studentId: student?.id ?? "",
          score: 0,
          status: "Mengerjakan",
          submittedAt: "",
          startedAt,
          answers: {},
        };
    persist({ ...data, examResults: [...data.examResults.filter((r) => r.id !== result.id), result] });
    sessionStorage.setItem(ACTIVE_EXAM_KEY, exam.id);
    setActive(exam);
    setAnswers(existing?.answers ?? {});
    startedAtRef.current = startedAt;
    setRemaining(examRemainingSeconds(exam, startedAt));
    setTokenFor(null);
    setLast(null);
    setError("");
  };

  const openExam = (exam: Exam) => {
    setError("");
    if (!examBrowserAllowed(exam)) return;
    const done = results.find((r) => r.examId === exam.id && r.status === "Selesai");
    if (done) return setLast({ title: exam.title, score: done.score, passed: done.score >= (exam.kkm ?? 75), showScore: exam.showResult !== false });
    if (!examOpen(exam)) return setError("Ujian belum dibuka guru.");
    if (data.examQuestions.filter((q) => q.examId === exam.id).length === 0) return setError("Soal ujian belum tersedia.");
    if (exam.token) {
      setTokenFor(exam);
      setToken("");
      return;
    }
    void confirmDialog({ title: `Masuk ujian ${exam.title}?`, confirmLabel: "Masuk ujian" }).then((ok) => {
      if (ok) startExam(exam);
    });
  };

  const enterByToken = () => {
    setError("");
    const found = visibleExams.find((e) => e.token === tokenInput.trim().toUpperCase());
    if (!found) return setError("Token ujian tidak ditemukan.");
    const done = results.find((r) => r.examId === found.id && r.status === "Selesai");
    if (done) return setLast({ title: found.title, score: done.score, passed: done.score >= (found.kkm ?? 75), showScore: found.showResult !== false });
    if (!examBrowserAllowed(found)) return;
    if (!examOpen(found)) return setError("Ujian belum dibuka guru.");
    if (data.examQuestions.filter((q) => q.examId === found.id).length === 0) return setError("Soal ujian belum tersedia.");
    if (enteredExamIds.includes(found.id)) return setError("Ujian sudah ada di daftar ujian.");
    setEnteredExamIds((prev) => [...prev, found.id]);
    setTokenInput("");
  };

  const startFromList = (exam: Exam) => {
    if (!examBrowserAllowed(exam)) return;
    const done = results.find((r) => r.examId === exam.id && r.status === "Selesai");
    if (done) return setLast({ title: exam.title, score: done.score, passed: done.score >= (exam.kkm ?? 75), showScore: exam.showResult !== false });
    void confirmDialog({ title: `Masuk ujian ${exam.title}?`, confirmLabel: "Mulai Mengerjakan" }).then((ok) => {
      if (ok) startExam(exam);
    });
  };

  const confirmToken = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenFor) return;
    if (token.trim() !== tokenFor.token) return setError("Token ujian salah.");
    startExam(tokenFor);
  };

  const persistAnswers = (next: Record<string, string>) => {
    if (!active || !student) return;
    const existing = data.examResults.find((r) => r.examId === active.id && r.studentId === student.id && r.status === "Mengerjakan");
    if (!existing) return;
    const updated = { ...existing, answers: next };
    persist({ ...data, examResults: [...data.examResults.filter((r) => r.id !== existing.id), updated] });
  };
  const setAnswer = (id: string, value: string) =>
    setAnswers((a) => {
      const next = { ...a, [id]: value };
      persistAnswers(next);
      return next;
    });
  const toggleComplex = (id: string, letter: string) => {
    const current = (answers[id] ?? "").split("|").filter(Boolean);
    setAnswer(id, (current.includes(letter) ? current.filter((l) => l !== letter) : [...current, letter]).sort().join("|"));
  };

  // skipConfirm dipakai saat konfirmasi sudah ditampilkan (tombol Hentikan Ujian)
  // dan saat waktu habis. Konfirmasi batal tidak boleh mengunci tombol.
  const finish = async (skipConfirm = false) => {
    if (!active || !student || finishingRef.current) return;
    finishingRef.current = true;
    const unanswered = questions.filter((q) => !(answers[q.id] ?? "").trim()).length;
    if (!skipConfirm) {
      const ok = await confirmDialog({
        title: "Kumpulkan jawaban?",
        message: unanswered ? `${unanswered} soal belum dijawab.` : "Semua soal sudah dijawab.",
        confirmLabel: "Kumpulkan",
      });
      if (!ok) {
        finishingRef.current = false;
        return;
      }
    }
    const pkg = data.questionPackages.find((p) => p.id === active.packageId);
    const { score } = gradeAnswers(questions, answers, { format: pkg?.scoringFormat ?? "Standar", weights: pkg?.weights });
    const existing = data.examResults.find((r) => r.examId === active.id && r.studentId === student.id);
    const result: ExamResult = {
      id: existing?.id ?? `er${Date.now()}`,
      examId: active.id,
      studentId: student.id,
      score,
      status: "Selesai",
      submittedAt: formatJakartaDateTime(),
      answers,
    };
    persist({ ...data, examResults: [...data.examResults.filter((r) => r.id !== result.id), result] });
    sessionStorage.removeItem(ACTIVE_EXAM_KEY);
    startedAtRef.current = null;
    setLast({ title: active.title, score, passed: score >= (active.kkm ?? 75), showScore: active.showResult !== false });
    setActive(null);
    finishingRef.current = false;
  };

  if (active) {
    return (
      <ExamTaker
        active={active}
        questions={questions}
        studentId={student?.id ?? ""}
        answers={answers}
        setAnswer={setAnswer}
        toggleComplex={toggleComplex}
        remaining={remaining}
        exitCount={activeResult?.exitCount ?? 0}
        blocked={examResultBlocked(activeResult, active.maxExits)}
        maxExits={active.maxExits ?? 0}
        extraLimit={activeResult?.extraLimit ?? 0}
        onExitIncident={recordExitIncident}
        onSubmit={() => void finish(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F5FB] text-[#171A2B]">
      <header className="sticky top-0 z-30 border-b border-[#E2E5EE] bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 md:px-6">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#5B60D6] text-xs font-bold text-white">S0</span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-bold">{data.profile.name}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#878D9E]">Siswa · {className}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden rounded-full border border-[#E2E5EE] px-3 py-1 text-xs text-[#4A5163] sm:block">{user.name}</span>
            <button onClick={() => { setProfileError(""); setProfileDone(""); setProfileOpen(true); }} className="rounded-lg border border-[#E2E5EE] px-3 py-1.5 text-xs text-[#4A5163] hover:bg-[#F1F3F8]">Profil Saya</button>
            <button onClick={logout} className="rounded-lg border border-[#E2E5EE] px-3 py-1.5 text-xs text-[#4A5163] hover:bg-[#F1F3F8]">Keluar</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 md:px-6">
          {last && (
            <div className={`mb-5 rounded-2xl border bg-white p-5 ${last.passed ? "border-[#BBE7D2]" : "border-[#F8D9B0]"}`}>
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#878D9E]">Hasil ujian</p>
              <p className="mt-1 text-base font-bold">{last.title}</p>
              <p className="mt-1 text-3xl font-bold text-[#5B60D6]">{last.showScore ? last.score : "--"}<span className="text-xs font-normal text-[#878D9E]">{last.showScore ? " / 100" : ""}</span></p>
              <p className="mt-1 text-xs text-[#4A5163]">
                {last.showScore
                  ? last.passed
                    ? "Selamat, nilai mencapai KKM."
                    : "Nilai belum mencapai KKM. Ikuti remedial dari guru."
                  : "Nilai belum dipublikasikan oleh guru."}
              </p>
            </div>
          )}

          <h1 className="text-lg font-bold">Masuk ujian dengan token</h1>
          <p className="mb-4 text-xs text-[#6B7280]">Masukkan token yang dibagikan guru untuk memulai ujian.</p>
          <div className="max-w-md rounded-2xl border border-[#E2E5EE] bg-white p-5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#878D9E]">Token ujian</label>
            <input
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="3 huruf 3 angka"
              className="mt-1.5 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]"
            />
            {error && <p className="mt-2 text-xs text-[#BE123C]">{error}</p>}
            <button onClick={enterByToken} className="mt-3 w-full rounded-lg bg-[#5B60D6] py-2.5 text-sm font-semibold text-white hover:bg-[#464CB9]">
              Masuk ujian
            </button>
          </div>

          {listedExamIds.length > 0 && (
            <>
              <h2 className="mb-2 mt-8 text-sm font-bold">Daftar ujian</h2>
              <div className="space-y-3">
                {listedExamIds.map((id) => {
                  const exam = visibleExams.find((e) => e.id === id);
                  if (!exam) return null;
                  return (
                    <div key={id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E5EE] bg-white p-4">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#171A2B]">{exam.title}</p>
                        <p className="text-xs text-[#6B7280]">{exam.subject} · {exam.duration} menit{examTokenVisible(exam) && exam.token ? ` · Token: ${exam.token}` : ""}</p>
                      </div>
                      <button
                        onClick={() => startFromList(exam)}
                        className="shrink-0 rounded-lg bg-[#5B60D6] px-4 py-2 text-sm font-semibold text-white hover:bg-[#464CB9]"
                      >
                        Mulai Mengerjakan
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <h2 className="mb-2 mt-8 text-sm font-bold">Riwayat nilai</h2>
          <div className="overflow-x-auto rounded-2xl border border-[#E2E5EE] bg-white">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-[#EEF0F6] text-left text-[10px] uppercase tracking-[0.14em] text-[#878D9E]">
                  <th className="px-4 py-3 font-medium">Ujian</th>
                  <th className="px-4 py-3 font-medium">Dikirim</th>
                  <th className="px-4 py-3 text-right font-medium">Nilai</th>
                </tr>
              </thead>
              <tbody>
                {results.filter((r) => r.status === "Selesai").map((r) => (
                  <tr key={r.id} className="border-b border-[#F1F3F8] last:border-0">
                    <td className="px-4 py-3">{visibleExams.find((e) => e.id === r.examId)?.title ?? "—"}</td>
                    <td className="px-4 py-3 text-xs text-[#6B7280]">{r.submittedAt ?? "—"}</td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {visibleExams.find((e) => e.id === r.examId)?.showResult === false ? "--" : r.score}
                    </td>
                  </tr>
                ))}
                {results.filter((r) => r.status === "Selesai").length === 0 && (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-xs text-[#6B7280]">Belum ada nilai.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </main>

      <Dialog open={profileOpen} onClose={() => setProfileOpen(false)} title="Profil Saya" subtitle={`${user.name} · ${className}`}>
        <form onSubmit={submitPassword} className="space-y-3">
          <div className="rounded-lg border border-[#E2E5EE] bg-[#F7F8FC] px-3 py-2 text-xs text-[#4A5163]">
            <p>NISN / Username: <b>{user.username || "—"}</b></p>
            <p className="mt-1">Perangkat aktif: <b>{loginSession?.deviceId === getDeviceId() ? "Perangkat ini" : "Perangkat lain"}</b></p>
          </div>
          <p className="text-sm font-bold text-[#171A2B]">Update Password</p>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            placeholder="Kata sandi saat ini"
            className="w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="Kata sandi baru (minimal 6 karakter)"
            className="w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]"
          />
          {profileError && <p className="rounded-lg bg-[#FDECEF] px-3 py-2 text-xs text-[#BE123C]">{profileError}</p>}
          {profileDone && <p className="rounded-lg bg-[#EAF7F0] px-3 py-2 text-xs text-[#0E9F6E]">{profileDone}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setProfileOpen(false)} className="rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm text-[#4A5163]">Tutup</button>
            <button type="submit" disabled={profileBusy} className="rounded-lg bg-[#5B60D6] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{profileBusy ? "Memproses…" : "Simpan Password"}</button>
          </div>
        </form>
      </Dialog>

      <Dialog open={!!tokenFor} onClose={() => setTokenFor(null)} title="Token ujian" subtitle={tokenFor?.title}>
        {tokenFor && (
          <form onSubmit={confirmToken} className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-[#4A5163]"><Lock size={14} className="text-[#5B60D6]" /> Masukkan token dari guru.</div>
            <input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Token 3 huruf 3 angka"
              autoFocus
              className="w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]"
            />
            {error && <p className="text-xs text-[#BE123C]">{error}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setTokenFor(null)} className="rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm text-[#4A5163]">Batal</button>
              <button type="submit" className="rounded-lg bg-[#5B60D6] px-4 py-2 text-sm font-semibold text-white">Mulai</button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}


/* ---------------------------- Pengerjaan ujian -------------------------- */

function ExamTaker({
  active, questions, studentId, answers, setAnswer, toggleComplex, remaining,
  exitCount, blocked, maxExits, extraLimit, onExitIncident, onSubmit,
}: {
  active: Exam;
  questions: ExamQuestion[];
  studentId: string;
  answers: Record<string, string>;
  setAnswer: (id: string, value: string) => void;
  toggleComplex: (id: string, letter: string) => void;
  remaining: number;
  exitCount: number;
  blocked: boolean;
  maxExits: number;
  extraLimit: number;
  onExitIncident: (type: string) => void;
  onSubmit: () => void;
}) {
  const [index, setIndex] = useState(0);
  const incidentRef = useRef(onExitIncident);
  incidentRef.current = onExitIncident;
  const hiddenRef = useRef(false);
  const lastIncidentRef = useRef(0);

  // Mode anti-curang: satu kali keluar dihitung satu pelanggaran.
  // Browser menembakkan blur dan visibilitychange berurutan untuk keluar yang sama,
  // jadi kejadian dalam jeda 2 detik dianggap satu keluar-masuk.
  useEffect(() => {
    if (!active.antiCheat) return;
    const fire = (type: string) => {
      const now = Date.now();
      if (now - lastIncidentRef.current < 2000) return;
      lastIncidentRef.current = now;
      incidentRef.current(type);
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (!hiddenRef.current) {
          hiddenRef.current = true;
          fire("keluar aplikasi/browser");
        }
      } else {
        hiddenRef.current = false;
      }
    };
    const onBlur = () => {
      if (document.hidden || hiddenRef.current) return;
      fire("keluar jendela ujian");
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
    };
  }, [active.antiCheat]);

  const forbidCopy = active.forbidCopy !== false;
  const stopCopy = (e: ClipboardEvent | MouseEvent) => {
    if (!forbidCopy) return;
    e.preventDefault();
  };
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [showNotif, setShowNotif] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [textSize, setTextSize] = useState<"sm" | "md" | "lg">("md");
  const safeIndex = Math.min(index, Math.max(0, questions.length - 1));
  const q = questions[safeIndex];
  const given = q ? (answers[q.id] ?? "") : "";
  const order = q && active?.shuffleChoices
    ? shuffledOrder(q.id, studentId, active?.id ?? "", q.options.length)
    : (q?.options.map((_, i) => i) ?? []);

  const toggleMark = () => {
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(safeIndex)) next.delete(safeIndex);
      else next.add(safeIndex);
      return next;
    });
  };

  const goPrev = () => setIndex((i) => Math.max(0, i - 1));
  const goNext = () => setIndex((i) => Math.min(questions.length - 1, i + 1));

  const textSizeClass = textSize === "sm" ? "text-xs" : textSize === "lg" ? "text-base" : "text-sm";
  const stopLimitMinutes = active.stopLimitMinutes ?? 20;
  const canStop = remaining <= stopLimitMinutes * 60;

  return (
    <div
      className="min-h-screen bg-[#F4F5FB] text-[#171A2B]"
      onCopy={stopCopy}
      onCut={stopCopy}
      onContextMenu={forbidCopy ? stopCopy : undefined}
      style={forbidCopy ? { userSelect: "none" } : undefined}
    >
      {blocked && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#171A2B]/60 p-4">
          <div className="max-w-md rounded-2xl border border-[#F5C2C7] bg-white p-6 text-center shadow-2xl">
            <p className="text-base font-bold text-[#BE123C]">Batas keluar-masuk terlampaui</p>
            <p className="mt-2 text-sm text-[#4A5163]">
              Anda tercatat keluar-masuk layar ujian {exitCount} kali (batas {maxExits + extraLimit}). Ujian diblokir sementara.
              Hubungi Guru/Admin untuk membuka blokir (Buka Blokir) atau menambah kuota +Limit agar bisa melanjutkan.
            </p>
          </div>
        </div>
      )}
      {/* Bilah atas penuh */}
      <header className="sticky top-0 z-30 h-12 border-b border-[#E2E5EE] bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-end gap-4 px-4 md:px-6">
          <div className="relative">
            <button onClick={() => setShowNotif((v) => !v)} className="relative text-[#6B7280] hover:text-[#171A2B]" aria-label="Notifikasi">
              <Bell size={18} />
              {(() => {
                const unanswered = questions.filter((qq) => !(answers[qq.id] ?? "").trim()).length;
                return unanswered > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-[16px] place-items-center rounded-full bg-[#BE123C] px-1 text-[9px] font-bold text-white">{unanswered}</span>
                ) : null;
              })()}
            </button>
            {showNotif && <div className="fixed inset-0 z-30" onClick={() => setShowNotif(false)} />}
            {showNotif && (
              <div className="absolute right-0 top-9 z-40 w-72 rounded-xl border border-[#E2E5EE] bg-white p-4 shadow-lg">
                <p className="text-sm font-bold text-[#171A2B]">Notifikasi Ujian</p>
                <div className="mt-2 space-y-2 text-xs text-[#4A5163]">
                  <p>Soal dijawab: {questions.filter((qq) => !!(answers[qq.id] ?? "").trim()).length} dari {questions.length}</p>
                  <p>Soal ragu-ragu: {marked.size}</p>
                  <p>Sisa waktu: {fmtClock(remaining)}</p>
                  {remaining <= 300 && (
                    <p className="rounded-lg bg-[#FDECEF] px-3 py-2 text-[#BE123C]">Waktu tersisa kurang dari 5 menit. Segera kumpulkan jawaban.</p>
                  )}
                  {questions.filter((qq) => !(answers[qq.id] ?? "").trim()).length > 0 && (
                    <button
                      onClick={() => { const idx = questions.findIndex((qq) => !(answers[qq.id] ?? "").trim()); if (idx >= 0) setIndex(idx); setShowNotif(false); }}
                      className="w-full rounded-lg bg-[#EFF0FD] py-2 text-xs font-semibold text-[#5B60D6]"
                    >
                      Ke soal belum dijawab
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
          <button onClick={() => { setShowNotif(false); setShowSettings(true); }} className="text-[#6B7280] hover:text-[#171A2B]" aria-label="Pengaturan"><GearIcon size={18} /></button>
        </div>
      </header>

      {/* Dua panel */}
      <main className="mx-auto max-w-6xl px-4 py-6 md:px-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[3fr_1fr]">
          {/* Panel kiri */}
          <div className="rounded-2xl border border-[#E2E5EE] bg-white p-5 shadow-sm md:p-6">
            {/* Kepala panel */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#878D9E]">SOAL NO.</span>
                <span className="grid h-8 w-8 place-items-center rounded-lg border border-[#E2E5EE] bg-[#F7F8FC] text-sm font-semibold">{safeIndex + 1}</span>
              </div>
              <div className="flex items-stretch overflow-hidden rounded-lg border border-[#F0DCBB]">
                <span className="bg-[#FFF6E8] px-3 py-1.5 text-[10px] font-bold text-[#B45309]">SISA WAKTU</span>
                <span className="bg-white px-3 py-1.5 text-sm font-semibold tabular-nums text-[#B45309]">{fmtClock(remaining)}</span>
              </div>
            </div>

            {/* Kotak soal */}
            <div className="mt-4 min-h-[240px] rounded-xl border border-[#E2E5EE] p-4">
              <div className={`${textSizeClass} whitespace-pre-wrap text-[#171A2B]`}><RichText text={q?.text ?? ""} /></div>
              {q?.image && <img src={q.image} alt="Gambar soal" className="mt-3 max-h-48 rounded-lg border border-[#E2E5EE] object-contain" />}
              <div className="my-3 border-t border-[#EEF0F6]" />
              {q?.type === "Pilihan Ganda" && (
                <div className="space-y-3">
                  {order.map((origIdx) => (
                    <label key={origIdx} className="flex cursor-pointer items-start gap-3">
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        checked={given === letters[origIdx]}
                        onChange={() => setAnswer(q.id, letters[origIdx])}
                        className="mt-1 h-4 w-4 accent-[#5B60D6]"
                      />
                      <span className={`${textSizeClass} text-[#171A2B]`}><RichText text={q.options[origIdx]} /></span>
                    </label>
                  ))}
                </div>
              )}
              {q?.type === "PG Kompleks" && (
                <div className="space-y-3">
                  {order.map((origIdx) => {
                    const on = given.split("|").includes(letters[origIdx]);
                    return (
                      <label key={origIdx} className="flex cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => toggleComplex(q.id, letters[origIdx])}
                          className="mt-1 h-4 w-4 accent-[#5B60D6]"
                        />
                        <span className={`${textSizeClass} text-[#171A2B]`}><RichText text={q.options[origIdx]} /></span>
                      </label>
                    );
                  })}
                </div>
              )}
              {q?.type === "Benar/Salah" && (
                <div className="space-y-3">
                  {["Benar", "Salah"].map((v) => (
                    <label key={v} className="flex cursor-pointer items-center gap-3">
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        checked={given === v}
                        onChange={() => setAnswer(q.id, v)}
                        className="h-4 w-4 accent-[#5B60D6]"
                      />
                      <span className={`${textSizeClass} text-[#171A2B]`}>{v}</span>
                    </label>
                  ))}
                </div>
              )}
              {q?.type === "Isian Singkat" && (
                <input
                  value={given}
                  onChange={(e) => setAnswer(q.id, e.target.value)}
                  placeholder="Tulis jawaban singkat…"
                  className="mt-2 w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]"
                />
              )}
              {q?.type === "Uraian" && (
                <textarea
                  value={given}
                  onChange={(e) => setAnswer(q.id, e.target.value)}
                  placeholder="Tulis jawaban uraian…"
                  className="mt-2 min-h-[100px] w-full rounded-lg border border-[#E2E5EE] px-3 py-2 text-sm outline-none focus:border-[#5B60D6]"
                />
              )}
            </div>

            {/* Tombol bawah */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <button
                onClick={goPrev}
                disabled={safeIndex === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E5EE] px-3 py-2 text-xs text-[#4A5163] disabled:opacity-40 sm:text-sm"
              >
                <ChevronLeft size={14} /> Soal Sebelumnya
              </button>
              <button
                onClick={toggleMark}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs sm:text-sm ${marked.has(safeIndex) ? "border-[#F0DCBB] bg-[#FFF6E8] text-[#B45309]" : "border-[#E2E5EE] text-[#4A5163]"}`}
              >
                {marked.has(safeIndex) ? <CheckSquare size={16} /> : <Square size={16} />} Ragu-Ragu
              </button>
              <button
                onClick={goNext}
                disabled={safeIndex === questions.length - 1}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E5EE] px-3 py-2 text-xs text-[#4A5163] disabled:opacity-40 sm:text-sm"
              >
                Soal Selanjutnya <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {/* Panel kanan */}
          <div className="rounded-2xl border border-[#E2E5EE] bg-white p-4 shadow-sm">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#878D9E]">NOMOR SOAL</p>
            <div className="mb-3 border-t border-[#EEF0F6]" />
            <div className="grid grid-cols-3 gap-1.5">
              {questions.map((_, i) => {
                const answered = Boolean((answers[questions[i].id] ?? "").trim());
                const isMarked = marked.has(i);
                const isCurrent = i === safeIndex;
                let cls = "border border-[#D9DCEC] bg-[#F1F3F8] text-[#878D9E]";
                if (isMarked) cls = "border border-[#F0DCBB] bg-[#FFF6E8] text-[#B45309]";
                else if (answered) cls = "border border-[#BBE7D2] bg-[#E8F6EF] text-[#047857]";
                if (isCurrent) cls += " ring-2 ring-[#5B60D6] ring-offset-1";
                return (
                  <button key={i} onClick={() => setIndex(i)} className={`h-9 rounded-lg text-sm font-medium ${cls}`}>
                    {i + 1}
                  </button>
                );
              })}
            </div>

            {/* Legenda */}
            <div className="mt-4 space-y-1.5 border-t border-[#EEF0F6] pt-3 text-[11px] text-[#4A5163]">
              <div className="flex items-center gap-2">
                <span className="h-4 w-4 rounded border border-[#BBE7D2] bg-[#E8F6EF]" />
                <span>= Sudah dijawab</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-4 w-4 rounded border border-[#F0DCBB] bg-[#FFF6E8]" />
                <span>= Ragu-ragu</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-4 w-4 rounded border border-[#D9DCEC] bg-[#F1F3F8]" />
                <span>= Belum dijawab</span>
              </div>
            </div>

            {/* Hentikan ujian */}
            <div className="mt-4 border-t border-[#EEF0F6] pt-3">
              <button
                disabled={!canStop}
                title={canStop ? "Hentikan ujian" : `Tombol aktif saat sisa waktu ${stopLimitMinutes} menit atau kurang`}
                onClick={async () => {
                  if (await confirmDialog({
                    title: "Hentikan ujian?",
                    message: "Setelah dihentikan, siswa tidak dapat mengerjakan soal ini kembali dan hasil pilihan ganda akan langsung terekam untuk guru/admin.",
                    confirmLabel: "Hentikan",
                  })) {
                    onSubmit();
                  }
                }}
                className={`w-full rounded-lg bg-[#BE123C] py-2.5 text-sm font-semibold text-white hover:bg-[#9F1239] disabled:cursor-not-allowed disabled:opacity-40`}
              >
                Hentikan Ujian
              </button>
            </div>
          </div>
        </div>
      </main>

      <Dialog open={showSettings} onClose={() => setShowSettings(false)} title="Pengaturan Tampilan" subtitle="Sesuaikan ukuran teks soal">
        <div className="space-y-3">
          <p className="text-xs font-medium text-[#4A5163]">Ukuran teks</p>
          <div className="flex gap-2">
            {(["sm", "md", "lg"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setTextSize(s)}
                className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold ${textSize === s ? "border-[#5B60D6] bg-[#EFF0FD] text-[#5B60D6]" : "border-[#E2E5EE] text-[#4A5163]"}`}
              >
                {s === "sm" ? "Kecil" : s === "md" ? "Sedang" : "Besar"}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#6B7280]">Pengaturan hanya berlaku selama ujian ini.</p>
        </div>
        <div className="mt-4 flex justify-end">
          <button onClick={() => setShowSettings(false)} className="rounded-lg bg-[#5B60D6] px-4 py-2 text-sm font-semibold text-white">Tutup</button>
        </div>
      </Dialog>
    </div>
  );
}
