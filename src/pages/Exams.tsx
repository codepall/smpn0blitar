import { useEffect, useMemo, useRef, useState } from "react";
import { confirmDialog } from "../lib/dialog";
import {
  Plus, FileText, PlayCircle, Lock, CheckCircle2, Clock, Trophy, Users2,
  Trash2, Pencil, ListChecks, Send, Timer, Save, X, CircleDot, RefreshCw, AlertTriangle, Download,
} from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, SearchInput, SearchSelect, Field, Tabs, EmptyState, Progress, Avatar } from "../components/ui";
import * as XLSX from "xlsx";
import { longDate } from "../lib/format";
import { dayOfDate, goHomeTime } from "../lib/bell";
import { examStatusBySchedule, jakartaNow, shuffledQuestions } from "../lib/examTime";
import InsertBar from "../components/InsertBar";
import { RichText } from "../components/RichText";
import QuestionBank from "./QuestionBank";
import type { Exam, ExamQuestion, ExamResult, QuestionType } from "../types";

const subjects = ["Matematika", "Bahasa Indonesia", "Bahasa Inggris", "IPA", "IPS", "Informatika", "Pendidikan Agama", "Seni Budaya", "PJOK"];
const questionTypes: QuestionType[] = ["Pilihan Ganda", "PG Kompleks", "Benar/Salah", "Isian Singkat", "Uraian"];
const letters = ["A", "B", "C", "D"];

const statusTone: Record<Exam["status"], "slate" | "blue" | "amber" | "green"> = {
  Draft: "slate",
  Terjadwal: "blue",
  Berlangsung: "amber",
  Selesai: "green",
};

const addMinutes = (time: string, minutes: number) => {
  const [h, m] = time.split(":").map(Number);
  const total = (h || 0) * 60 + (m || 0) + minutes;
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};

const genExamToken = () => {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let t = "";
  for (let i = 0; i < 3; i++) t += letters[Math.floor(Math.random() * letters.length)];
  for (let i = 0; i < 3; i++) t += Math.floor(Math.random() * 10);
  return t;
};

const defaultExamEnd = (date: string) => goHomeTime(dayOfDate(date) ?? "Jumat");

const blankExam = (): Exam => ({
  id: "", title: "", subject: "Matematika", classId: "", classIds: [], level: "Semua", type: "PTS",
  date: "", start: "07:30", end: "", duration: 90, questions: 30,
  status: "Terjadwal", token: genExamToken(), teacherId: "",
  kkm: 75, shuffle: true, showResult: false, shuffleChoices: false, packageId: "", stopLimitMinutes: 20,
  repeat: false, examBrowserOnly: false, antiCheat: false, maxExits: 0, forbidCopy: true,
});

const blankQuestion = (examId: string): ExamQuestion => ({
  id: "", examId, type: "Pilihan Ganda", text: "",
  options: ["", "", "", ""], answer: "A", points: 10, explanation: "",
});

/** Kunci "A|C" dan jawaban peserta dibandingkan tanpa peduli urutan. */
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
    if (q.type === "Isian Singkat") { if (given.toLowerCase() === q.answer.trim().toLowerCase()) earned += q.points; return; }
    // Uraian dinilai manual oleh guru lewat tab Hasil & Nilai.
  });
  return { score: total ? Math.round((earned / total) * 100) : 0, total, earned };
};

const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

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

export default function Exams() {
  const { data, save, remove, replace, notify } = useStore();
  const [view, setView] = useState<"ujian" | "hasil" | "bank" | "arsip">("ujian");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | Exam["status"]>("all");
  const [editing, setEditing] = useState<Exam | null>(null);
  const [selectedId, setSelectedId] = useState(
    data.exams.find((e) => e.status === "Selesai")?.id ?? data.exams[0]?.id ?? "",
  );
  const [bankExam, setBankExam] = useState<Exam | null>(null);
  const [qDraft, setQDraft] = useState<ExamQuestion | null>(null);
  const qRef = useRef<HTMLTextAreaElement>(null);
  const [takeExam, setTakeExam] = useState<Exam | null>(null);
  const [takeStudentId, setTakeStudentId] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [remaining, setRemaining] = useState(0);

  const className = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);
  const teacherName = useMemo(() => new Map(data.teachers.map((t) => [t.id, t.name])), [data.teachers]);
  const studentById = useMemo(() => new Map(data.students.map((s) => [s.id, s])), [data.students]);

  const questionsOf = (examId: string) => data.examQuestions.filter((x) => x.examId === examId);
  const takeList = takeExam
    ? shuffledQuestions(questionsOf(takeExam.id), takeExam.id, takeStudentId, takeExam.shuffle !== false)
    : [];
  const bankCount = (exam: Exam) => questionsOf(exam.id).length || exam.questions;
  const studentsForExam = (exam: Exam) => {
    const classes = exam.classIds && exam.classIds.length ? exam.classIds : (exam.classId ? [exam.classId] : []);
    return data.students.filter((s) => {
      if (s.status !== "Aktif") return false;
      if (classes.length && !classes.includes(s.classId)) return false;
      if (exam.level && exam.level !== "Semua") {
        const cls = data.classes.find((c) => c.id === s.classId);
        if (cls && !cls.name.includes(exam.level.replace("Kelas ", ""))) return false;
      }
      return true;
    });
  };

  // Ujian diarsipkan tidak tampil di daftar, hasil, maupun portal siswa.
  const visibleExams = useMemo(() => data.exams.filter((e) => !e.archived), [data.exams]);
  const archivedExams = useMemo(() => data.exams.filter((e) => e.archived), [data.exams]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return visibleExams.filter((e) => {
      const okQ = !t || e.title.toLowerCase().includes(t) || e.subject.toLowerCase().includes(t) || (className.get(e.classId ?? "") ?? "").toLowerCase().includes(t);
      const okS = status === "all" || e.status === status;
      return okQ && okS;
    });
  }, [visibleExams, q, status, className]);

  const live = visibleExams.filter((e) => e.status === "Berlangsung").length;
  const scheduled = visibleExams.filter((e) => e.status === "Terjadwal").length;
  const totalQuestions = data.examQuestions.length;
  const done = visibleExams.filter((e) => e.status === "Selesai").length;

  const selected = visibleExams.find((e) => e.id === selectedId) ?? null;
  const results = useMemo(
    () =>
      data.examResults
        .filter((r) => r.examId === selectedId)
        .map((r) => ({ ...r, student: studentById.get(r.studentId) }))
        .sort((a, b) => b.score - a.score),
    [data.examResults, selectedId, studentById],
  );

  const graded = results.filter((r) => r.status === "Selesai");
  const kkm = selected?.kkm ?? 75;
  const average = graded.length ? Math.round(graded.reduce((a, b) => a + b.score, 0) / graded.length) : 0;
  const passed = graded.filter((r) => r.score >= kkm).length;
  const passRate = graded.length ? Math.round((passed / graded.length) * 100) : 0;
  const bankQuestions = selected ? questionsOf(selected.id) : [];

  const exportResults = () => {
    if (!selected) return;
    const rows = results.map((r) => ({
      Peringkat: 0,
      Nama: r.student?.name ?? "",
      NIS: r.student?.nis ?? "",
      Kelas: className.get(selected.classId ?? "") ?? "",
      Status: r.status,
      Dikirim: r.submittedAt ?? "",
      Nilai: r.score,
    }));
    rows.forEach((row, i) => { row.Peringkat = i + 1; });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Hasil Ujian");
    XLSX.writeFile(wb, `hasil-ujian-${selected.title.replace(/[^a-z0-9]/gi, "-")}.xlsx`);
    notify("Hasil ujian diekspor ke XLSX.", "info");
  };

  /** Inovasi: siswa di bawah KKM langsung dikumpulkan untuk remedial. */
  const remedial = graded.filter((r) => r.score < kkm && r.student);

  const createRemedial = () => {
    if (!selected) return;
    if (remedial.length === 0) return notify("Semua peserta sudah mencapai KKM.", "info");
    const id = uid("ex");
    const title = `Remedial ${selected.subject} — ${className.get(selected.classId ?? "") ?? "Kelas"}`;
    save("exams", {
      ...selected,
      id,
      title,
      type: "Ulangan Harian",
      date: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }),
      duration: 60,
      status: "Terjadwal",
      token: String(Math.floor(100000 + Math.random() * 900000)),
    });
    questionsOf(selected.id).forEach((question) =>
      save("examQuestions", { ...question, id: uid("eq"), examId: id }),
    );
    notify(`Ujian remedial dibuat. ${remedial.length} siswa perlu remedial, ${questionsOf(selected.id).length} soal disalin.`);
    setSelectedId(id);
    setView("ujian");
  };

  useEffect(() => {
    if (!takeExam) return;
    setRemaining(takeExam.duration * 60);
    setAnswers({});
    setTakeStudentId("");
  }, [takeExam]);

  useEffect(() => {
    if (!takeExam) return;
    const timer = setInterval(() => setRemaining((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [takeExam]);

  const submitExamForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.subject.trim()) return notify("Mata pelajaran wajib diisi.", "error");
    if (editing.duration < 10) return notify("Durasi minimal 10 menit.", "error");
    const end = editing.end?.trim() || defaultExamEnd(editing.date);
    const title = editing.title.trim() || `${editing.type} ${editing.subject}`;
    const now = jakartaNow();
    const startsLater = Boolean(editing.date && editing.start) && `${editing.date} ${editing.start}` > `${now.date} ${now.time}`;
    const id = editing.id || uid("ex");
    const previous = editing.id ? data.exams.find((x) => x.id === editing.id) : null;
    // Jadwal yang diubah (mis. ujian lama dijadwalkan ulang ke hari ini) membuat
    // status mengikuti waktu baru, tidak tertahan di status lama.
    const scheduleChanged = Boolean(previous) && (
      previous!.date !== editing.date ||
      previous!.start !== editing.start ||
      (previous!.end ?? "") !== end ||
      previous!.duration !== editing.duration
    );
    let status: Exam["status"] = startsLater && editing.status === "Berlangsung" ? "Terjadwal" : editing.status;
    if (editing.status === "Draft") status = "Draft";
    else if (scheduleChanged) status = examStatusBySchedule({ ...editing, end }, now);
    const selectedPackage = data.questionPackages.find((p) => p.id === editing.packageId);
    const packageQuestions = selectedPackage
      ? data.bankQuestions.filter((q) => q.packageId === selectedPackage.id)
      : [];
    const owned = questionsOf(id);
    const packageChanged = Boolean(selectedPackage && selectedPackage.id !== previous?.packageId);
    const shouldLoadPackage = Boolean(selectedPackage) && packageQuestions.length > 0 && (!editing.id || packageChanged || owned.length === 0);
    if (shouldLoadPackage && owned.length > 0 && packageChanged) {
      if (!(await confirmDialog({ title: "Ganti soal ujian?", message: `${packageQuestions.length} soal dari paket "${selectedPackage!.name}" akan dipakai. Soal lama di ujian ini diganti.`, confirmLabel: "Ganti soal" }))) return;
    }
    save("exams", {
      ...editing,
      id,
      title,
      teacherId: editing.teacherId || data.teachers[0]?.id || "",
      end,
      status,
      questions: packageQuestions.length || editing.questions,
      packageId: selectedPackage?.id ?? "",
    });
    if (shouldLoadPackage) {
      const copies: ExamQuestion[] = packageQuestions.map((q) => ({
        id: uid("eq"),
        examId: id,
        type: q.type,
        level: q.level,
        text: q.text,
        options: q.options,
        image: q.image,
        optionImages: q.optionImages,
        answer: q.answer,
        points: q.points,
        explanation: q.explanation,
        irtScore: q.irtScore,
      }));
      replace("examQuestions", [...data.examQuestions.filter((q) => q.examId !== id), ...copies]);
      notify(`${copies.length} soal dari paket "${selectedPackage!.name}" dimuat ke ujian.`);
    } else {
      notify(editing.id ? "Ujian diperbarui." : `Ujian "${title}" dibuat.`);
    }
    setEditing(null);
  };

  /** Nilai ujian masuk otomatis ke mata pelajaran yang sama di E-Rapor. */
  const syncToReport = (exam: Exam, silent = false) => {
    const finished = data.examResults.filter((r) => r.examId === exam.id && r.status === "Selesai");
    if (finished.length === 0) {
      if (!silent) notify("Belum ada nilai ujian yang bisa dikirim.", "error");
      return;
    }
    const field = exam.type === "PTS" ? "midterm" : exam.type === "PAS" ? "final" : "assignment";
    finished.forEach((r) => {
      const existing = data.grades.find((g) => g.studentId === r.studentId && g.subject === exam.subject);
      const base = existing ?? {
        id: uid("g"), studentId: r.studentId, subject: exam.subject,
        semester: `Ganjil ${data.profile.academicYear}`, assignment: 0, midterm: 0, final: 0,
      };
      save("grades", { ...base, [field]: r.score });
    });
    notify(`${finished.length} nilai ${exam.subject} masuk ke E-Rapor.`);
  };

  const advance = async (exam: Exam) => {
    const next: Record<Exam["status"], Exam["status"] | null> = {
      Draft: "Terjadwal", Terjadwal: "Berlangsung", Berlangsung: "Selesai", Selesai: null,
    };
    const to = next[exam.status];
    if (!to) return;
    if (!(await confirmDialog({ title: `Ubah status "${exam.title}"?`, message: `Status berubah dari ${exam.status} menjadi ${to}.`, confirmLabel: "Ubah status" }))) return;
    save("exams", { ...exam, status: to });
    notify(`"${exam.title}" sekarang ${to}.`);
    if (to === "Selesai") syncToReport({ ...exam, status: to }, true);
  };

  const advanceLabel: Record<Exam["status"], string> = {
    Draft: "Terbitkan", Terjadwal: "Mulai Ujian", Berlangsung: "Selesaikan", Selesai: "Selesai",
  };

  const setScore = (r: ExamResult, raw: string) => {
    const score = Math.min(100, Math.max(0, Number(raw) || 0));
    save("examResults", {
      ...r, score, status: score > 0 ? "Selesai" : r.status,
      submittedAt: score > 0 ? new Date().toISOString().slice(0, 16).replace("T", " ") : r.submittedAt,
    });
    notify("Nilai peserta disimpan.");
  };

  const saveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qDraft) return;
    if (!qDraft.text.trim()) return notify("Teks soal wajib diisi.", "error");
    if ((qDraft.type === "Pilihan Ganda" || qDraft.type === "PG Kompleks") && qDraft.options.filter((o) => o.trim()).length < 2)
      return notify("Isi minimal dua pilihan jawaban.", "error");
    if (qDraft.type !== "Uraian" && !qDraft.answer.trim()) return notify("Kunci jawaban wajib diisi.", "error");
    save("examQuestions", { ...qDraft, id: qDraft.id || uid("eq") });
    notify(qDraft.id ? "Soal diperbarui." : "Soal ditambahkan.");
    setQDraft(null);
  };

  const submitTake = async () => {
    if (!takeExam) return;
    if (!takeStudentId) return notify("Pilih siswa peserta dulu.", "error");
    const list = questionsOf(takeExam.id);
    if (list.length === 0) return notify("Bank soal masih kosong.", "error");
    const unanswered = list.filter((q) => !(answers[q.id] ?? "").trim()).length;
    if (!(await confirmDialog({ title: "Kumpulkan jawaban?", message: unanswered ? `${unanswered} soal belum dijawab.` : "Semua soal sudah dijawab.", confirmLabel: "Kumpulkan" }))) return;
    const { score } = gradeAnswers(list, answers);
    const existing = data.examResults.find((r) => r.examId === takeExam.id && r.studentId === takeStudentId);
    save("examResults", {
      id: existing?.id ?? uid("er"),
      examId: takeExam.id,
      studentId: takeStudentId,
      score,
      status: "Selesai",
      submittedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
      answers,
    });
    notify(`Ujian dikumpulkan. Nilai ${score}. Soal uraian dapat dikoreksi manual.`);
    setTakeExam(null);
  };

  const setAnswer = (questionId: string, value: string) => setAnswers((a) => ({ ...a, [questionId]: value }));
  const toggleComplex = (questionId: string, letter: string) => {
    const current = (answers[questionId] ?? "").split("|").filter(Boolean);
    const next = current.includes(letter) ? current.filter((l) => l !== letter) : [...current, letter].sort();
    setAnswer(questionId, next.join("|"));
  };

  // Halaman khusus pengelolaan soal ujian (bukan modal), agar tidak tertutup tidak sengaja.
  if (bankExam) {
    const examQuestions = questionsOf(bankExam.id);
    const totalPoints = examQuestions.reduce((a, b) => a + b.points, 0);
    return (
      <div>
        <PageHeader
          eyebrow="Layanan E-Sekolah"
          title={`Bank Soal — ${bankExam.title}`}
          description={`${bankExam.subject} · ${examQuestions.length} soal · ${totalPoints} poin${bankExam.packageId ? ` · Paket ${data.questionPackages.find((p) => p.id === bankExam.packageId)?.name ?? "bank soal"}` : ""}`}
          action={
            <Button variant="ghost" onClick={() => { setBankExam(null); setQDraft(null); }}>
              <X size={16} /> Kembali
            </Button>
          }
        />

        {qDraft ? (
          <Card className="p-4 md:p-5 mb-5">
            <form onSubmit={saveQuestion} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Tipe soal">
                  <select
                    className="input"
                    value={qDraft.type}
                    onChange={(e) => {
                      const type = e.target.value as QuestionType;
                      setQDraft({
                        ...qDraft, type,
                        options: type === "Pilihan Ganda" || type === "PG Kompleks" ? (qDraft.options.length ? qDraft.options : ["", "", "", ""]) : [],
                        answer: type === "Benar/Salah" ? "Benar" : type === "PG Kompleks" ? "A" : type === "Isian Singkat" || type === "Uraian" ? "" : "A",
                      });
                    }}
                  >
                    {questionTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Poin">
                  <input type="number" min={1} className="input" value={qDraft.points} onChange={(e) => setQDraft({ ...qDraft, points: Number(e.target.value) })} />
                </Field>
                <Field label="Jenjang">
                  <select className="input" value={qDraft.level ?? "Kelas 7"} onChange={(e) => setQDraft({ ...qDraft, level: e.target.value as ExamQuestion["level"] })}>
                    <option value="Kelas 7">Kelas 7</option>
                    <option value="Kelas 8">Kelas 8</option>
                    <option value="Kelas 9">Kelas 9</option>
                  </select>
                </Field>
              </div>

              <Field label="Teks soal">
                <textarea
                  ref={qRef}
                  className="input min-h-[90px]"
                  value={qDraft.text}
                  onChange={(e) => setQDraft({ ...qDraft, text: e.target.value })}
                  placeholder="Tulis pertanyaan…"
                />
                <InsertBar textareaRef={qRef} value={qDraft.text} onChange={(text) => setQDraft({ ...qDraft, text })} />
              </Field>

              <Field label="Gambar soal (opsional)">
                <input
                  type="file"
                  accept="image/*"
                  className="input py-2 text-xs"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setQDraft((prev) => (prev ? { ...prev, image: String(reader.result) } : prev));
                    reader.readAsDataURL(file);
                  }}
                />
                {qDraft.image && (
                  <div className="mt-2 flex items-center gap-2">
                    <img src={qDraft.image} alt="Gambar soal" className="h-24 rounded-lg border border-white/10 object-contain" />
                    <button type="button" onClick={() => setQDraft({ ...qDraft, image: undefined })} className="text-[11px] text-rose-400">Hapus gambar</button>
                  </div>
                )}
              </Field>

              {(qDraft.type === "Pilihan Ganda" || qDraft.type === "PG Kompleks") && (
                <div className="space-y-2">
                  <p className="label">Pilihan jawaban dan kunci</p>
                  {qDraft.options.map((opt, i) => {
                    const letter = letters[i];
                    const chosen = qDraft.type === "PG Kompleks" ? qDraft.answer.split("|").includes(letter) : qDraft.answer === letter;
                    return (
                      <div key={i} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setQDraft({
                              ...qDraft,
                              answer: qDraft.type === "PG Kompleks"
                                ? (chosen ? qDraft.answer.split("|").filter((l) => l !== letter).join("|") : [...qDraft.answer.split("|").filter(Boolean), letter].sort().join("|"))
                                : letter,
                            })
                          }
                          className={`h-8 w-8 shrink-0 rounded-lg border text-[11px] font-semibold ${chosen ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300" : "border-white/10 text-slate-400"}`}
                          title="Tandai kunci jawaban"
                        >
                          {letter}
                        </button>
                        <input className="input py-2 text-sm" value={opt} onChange={(e) => {
                          const options = [...qDraft.options];
                          options[i] = e.target.value;
                          setQDraft({ ...qDraft, options });
                        }} placeholder={`Pilihan ${letter}`} />
                      </div>
                    );
                  })}
                  <p className="text-[11px] text-slate-500">
                    {qDraft.type === "PG Kompleks" ? "Klik huruf untuk memilih lebih dari satu kunci." : "Klik huruf untuk memilih satu kunci."}
                  </p>
                </div>
              )}

              {qDraft.type === "Benar/Salah" && (
                <div>
                  <p className="label">Kunci jawaban</p>
                  <div className="flex gap-2">
                    {["Benar", "Salah"].map((v) => (
                      <button key={v} type="button" onClick={() => setQDraft({ ...qDraft, answer: v })}
                        className={`rounded-lg border px-4 py-2 text-sm ${qDraft.answer === v ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300" : "border-white/10 text-slate-400"}`}>
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(qDraft.type === "Isian Singkat" || qDraft.type === "Uraian") && (
                <Field label={qDraft.type === "Uraian" ? "Kunci / pedoman penilaian (opsional)" : "Kunci jawaban"}>
                  <input className="input" value={qDraft.answer} onChange={(e) => setQDraft({ ...qDraft, answer: e.target.value })} placeholder={qDraft.type === "Uraian" ? "Kata kunci penilaian" : "Jawaban benar"} />
                </Field>
              )}

              <Field label="Pembahasan (opsional)">
                <textarea className="input min-h-[60px]" value={qDraft.explanation ?? ""} onChange={(e) => setQDraft({ ...qDraft, explanation: e.target.value })} placeholder="Penjelasan jawaban…" />
              </Field>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setQDraft(null)}><X size={15} /> Batal</Button>
                <Button type="submit"><Save size={15} /> Simpan Soal</Button>
              </div>
            </form>
          </Card>
        ) : (
          <Button onClick={() => setQDraft(blankQuestion(bankExam.id))}><Plus size={15} /> Tambah Soal</Button>
        )}

        <div className="space-y-2 mt-4">
          {examQuestions.map((question, i) => (
            <div key={question.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] text-slate-500">Soal {i + 1}</span>
                    <Badge tone={question.type === "Uraian" ? "amber" : question.type === "PG Kompleks" ? "violet" : "blue"}>{question.type}</Badge>
                    <span className="text-[11px] text-slate-500">{question.points} poin</span>
                  </div>
                  <p className="text-sm text-slate-200 mt-2 whitespace-pre-wrap"><RichText text={question.text || "(belum diisi)"} /></p>
                  {question.image && <img src={question.image} alt="Gambar soal" className="mt-2 max-h-40 rounded-lg border border-white/10 object-contain" />}
                  {question.options.length > 0 && (
                    <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {question.options.map((opt, oi) => (
                        <li key={oi} className={`text-xs rounded-md border px-2 py-1 ${question.answer.split("|").includes(letters[oi]) ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200" : "border-white/10 text-slate-400"}`}>
                          <span className="font-semibold mr-1.5">{letters[oi]}.</span>{opt || "—"}
                        </li>
                      ))}
                    </ul>
                  )}
                  {question.answer && question.options.length === 0 && (
                    <p className="text-[11px] text-emerald-300 mt-1.5">Kunci: {question.answer}</p>
                  )}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => setQDraft(question)} className="p-2 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-white/[0.06]" aria-label="Ubah soal"><Pencil size={14} /></button>
                  <button onClick={async () => { if (await confirmDialog({ title: "Hapus soal ini?", tone: "danger", confirmLabel: "Hapus" })) remove("examQuestions", question.id); }} className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10" aria-label="Hapus soal"><Trash2 size={14} /></button>
                </div>
              </div>
            </div>
          ))}
          {examQuestions.length === 0 && (
            <Card><EmptyState title="Bank soal kosong" description="Tambahkan soal atau buat paket soal." /></Card>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Layanan E-Sekolah"
        title="E-Ujian"
        description="Buat ujian, susun bank soal dengan banyak tipe, atur waktu, lalu kerjakan langsung. Nilai otomatis masuk ke E-Rapor."
        action={
          <>
            <a
              href="/portal-e-ujian.html"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gold-500/40 text-gold-300 px-4 py-2.5 text-sm font-medium transition hover:bg-gold-500/10"
            >
              <Users2 size={16} /> Portal Siswa & Guru
            </a>
            <Button onClick={() => setEditing({ ...blankExam(), classId: data.classes[0]?.id ?? "" })}><Plus size={16} /> Buat Ujian</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Sedang Berlangsung", v: live, i: PlayCircle, tone: "text-amber-300" },
          { l: "Terjadwal", v: scheduled, i: Clock, tone: "text-sky-300" },
          { l: "Ujian Selesai", v: done, i: CheckCircle2, tone: "text-emerald-300" },
          { l: "Soal di Bank", v: totalQuestions, i: FileText, tone: "text-slate-50" },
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
        <div className="flex flex-col lg:flex-row gap-3">
          <Tabs value={view} onChange={setView} tabs={[{ key: "ujian", label: "Daftar Ujian", count: visibleExams.length }, { key: "hasil", label: "Hasil & Nilai" }, { key: "bank", label: "Bank Soal" }, { key: "arsip", label: "Arsip", count: archivedExams.length }]} />
          {view === "ujian" ? (
            <>
              <SearchInput value={q} onChange={setQ} placeholder="Cari ujian, mapel, kelas…" className="w-full lg:w-72 lg:ml-auto" />
              <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="input lg:w-44">
                <option value="all">Semua status</option>
                <option value="Draft">Draft</option>
                <option value="Terjadwal">Terjadwal</option>
                <option value="Berlangsung">Berlangsung</option>
                <option value="Selesai">Selesai</option>
              </select>
            </>
          ) : view === "hasil" ? (
            <>
              <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="input lg:w-96 lg:ml-auto">
                {visibleExams.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
              </select>
              {selected && (
                <Button variant="outline" onClick={() => syncToReport(selected)}><Send size={15} /> Kirim ke E-Rapor</Button>
              )}
            </>
          ) : null}
        </div>
      </Card>

      {view === "bank" ? (
        <QuestionBank />
      ) : view === "arsip" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {archivedExams.map((e) => (
            <Card key={e.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Badge tone="slate">Diarsipkan</Badge>
                  <h3 className="font-display text-lg text-slate-50 mt-2.5 leading-snug">{e.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{e.subject} · {longDate(e.date)} · {e.start}–{e.end || defaultExamEnd(e.date)}</p>
                  <p className="text-xs text-slate-500 mt-1">{questionsOf(e.id).length} soal · {data.examResults.filter((r) => r.examId === e.id).length} hasil · token {e.token}</p>
                </div>
                <button
                  onClick={async () => {
                    if (!(await confirmDialog({ title: `Pulihkan ujian "${e.title}"?`, message: "Ujian, soal, dan nilainya akan tampil kembali.", confirmLabel: "Pulihkan" }))) return;
                    save("exams", { ...e, archived: false });
                    notify("Ujian dipulihkan.");
                  }}
                  className="shrink-0 rounded-lg border border-emerald-500/30 text-emerald-300 px-3 py-1.5 text-xs font-semibold hover:bg-emerald-500/10"
                >
                  Pulihkan
                </button>
              </div>
            </Card>
          ))}
          {archivedExams.length === 0 && (
            <Card className="lg:col-span-2"><EmptyState title="Belum ada ujian diarsipkan" description="Arsipkan ujian dari daftar ujian. Ujian yang diarsipkan bisa dipulihkan." /></Card>
          )}
        </div>
      ) : view === "ujian" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((e) => {
            const participants = studentsForExam(e).length;
            const submitted = data.examResults.filter((r) => r.examId === e.id && r.status !== "Belum").length;
            const totalPoints = questionsOf(e.id).reduce((a, b) => a + b.points, 0);
            return (
              <Card key={e.id} className="p-5 animate-fadeUp">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge tone={statusTone[e.status]}>{e.status}</Badge>
                      <Badge tone="slate">{e.type}</Badge>
                    </div>
                    <h3 className="font-display text-lg text-slate-50 mt-2.5 leading-snug">{e.title}</h3>
                    <p className="text-xs text-slate-400 mt-1">
                      {e.level && e.level !== "Semua" ? e.level : "Semua jenjang"} · {teacherName.get(e.teacherId) ?? "—"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-slate-500">Token</p>
                    <p className="font-display text-lg text-gold-300 tracking-[0.18em]">{e.token}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-4 text-xs">
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                    <p className="text-slate-500">Jadwal</p>
                    <p className="text-slate-200 mt-0.5">{longDate(e.date)}</p>
                    <p className="text-slate-500 text-[11px]">{e.start}–{e.end || defaultExamEnd(e.date)} · {e.duration} menit</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                    <p className="text-slate-500">Bank soal</p>
                    <p className="text-slate-200 mt-0.5">{bankCount(e)} butir</p>
                    <p className="text-slate-500 text-[11px]">{e.packageId ? data.questionPackages.find((p) => p.id === e.packageId)?.name ?? "Paket" : (totalPoints ? `${totalPoints} poin` : "belum ada poin")}</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                    <p className="text-slate-500">Peserta</p>
                    <p className="text-slate-200 mt-0.5">{participants} siswa</p>
                    <p className="text-slate-500 text-[11px]">{submitted} masuk</p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex justify-between text-[11px] text-slate-500 mb-1.5">
                    <span>Progres pengumpulan</span>
                    <span>{participants ? Math.round((submitted / participants) * 100) : 0}%</span>
                  </div>
                  <Progress value={participants ? (submitted / participants) * 100 : 0} tone={submitted === participants && participants > 0 ? "green" : "gold"} />
                </div>

                <div className="mt-4 pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                  <button onClick={() => { setSelectedId(e.id); setView("hasil"); }} className="text-[11px] text-slate-400 hover:text-sky-300 inline-flex items-center gap-1.5">
                    <Trophy size={12} /> Lihat hasil
                  </button>
                  <div className="flex flex-wrap gap-1.5">
                    <button onClick={() => { setBankExam(e); setQDraft(null); }} className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-white/10 text-slate-300 px-2.5 py-1.5 hover:bg-white/[0.05]">
                      <ListChecks size={12} /> Soal ({questionsOf(e.id).length})
                    </button>
                    <button onClick={() => { setTakeExam(e); }} className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-sky-500/30 text-sky-300 px-2.5 py-1.5 hover:bg-sky-500/10">
                      <PlayCircle size={12} /> Kerjakan
                    </button>
                    <button onClick={() => setEditing(e)} className="text-[11px] rounded-lg border border-white/10 text-slate-300 px-2.5 py-1.5 hover:bg-white/[0.05]">Ubah</button>
                    <button onClick={async () => {
                      if (!(await confirmDialog({ title: `Arsipkan ujian "${e.title}"?`, message: "Ujian disembunyikan seperti dihapus. Soal dan nilai tetap tersimpan dan bisa dipulihkan.", confirmLabel: "Arsipkan" }))) return;
                      save("exams", { ...e, archived: true });
                      notify("Ujian diarsipkan. Pulihkan dari tab Arsip.");
                    }} className="text-[11px] rounded-lg border border-amber-500/30 text-amber-300 px-2.5 py-1.5 hover:bg-amber-500/10">Arsipkan</button>
                    <button onClick={async () => {
                      if (!(await confirmDialog({ title: `Hapus ujian "${e.title}"?`, message: "Soal dan nilai terkait ikut terhapus.", tone: "danger", confirmLabel: "Hapus" }))) return;
                      questionsOf(e.id).forEach((q) => remove("examQuestions", q.id));
                      data.examResults.filter((r) => r.examId === e.id).forEach((r) => remove("examResults", r.id));
                      remove("exams", e.id);
                      notify("Ujian dihapus.");
                    }} className="text-[11px] rounded-lg border border-rose-500/30 text-rose-300 px-2.5 py-1.5 hover:bg-rose-500/10">Hapus</button>
                    {e.status !== "Selesai" && (
                      <button onClick={() => advance(e)} className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-gold-500/30 text-gold-300 px-2.5 py-1.5 hover:bg-gold-500/10">
                        <PlayCircle size={12} /> {advanceLabel[e.status]}
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
          {filtered.length === 0 && <Card className="lg:col-span-2"><EmptyState title="Ujian tidak ditemukan" description="Ubah filter atau buat ujian baru." /></Card>}
        </div>
      ) : selected ? (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
            {[
              { l: "Peserta", v: results.length, i: Users2 },
              { l: "Sudah Dinilai", v: graded.length, i: CheckCircle2 },
              { l: "Rata-rata", v: average || "—", i: FileText },
              { l: `Lulus (≥${kkm})`, v: `${passRate}%`, i: Trophy },
            ].map((s) => (
              <Card key={s.l} className="px-5 py-4">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{s.l}</p>
                  <s.i size={15} className="text-slate-500" />
                </div>
                <p className="text-xl font-semibold text-slate-50 mt-1.5">{s.v}</p>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-slate-100">{selected.title}</p>
                <p className="text-[11px] text-slate-500">{longDate(selected.date)} · {selected.start}–{selected.end || defaultExamEnd(selected.date)} · {bankQuestions.length} soal di bank · token {selected.token}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={exportResults}><Download size={15} /> Ekspor Hasil</Button>
                <Badge tone={statusTone[selected.status]}>{selected.status}</Badge>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[700px]">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                    <th className="px-5 py-3.5 font-medium">#</th>
                    <th className="px-4 py-3.5 font-medium">Siswa</th>
                    <th className="px-4 py-3.5 font-medium">Status</th>
                    <th className="px-4 py-3.5 font-medium">Dikirim</th>
                    <th className="px-5 py-3.5 font-medium text-right">Nilai</th>
                    <th className="px-4 py-3.5 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r, i) => (
                    <tr key={r.id} className="table-row">
                      <td className="px-5 py-3 text-slate-500">{i + 1}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={r.student?.name ?? "?"} size="sm" />
                          <div className="min-w-0">
                            <p className="text-slate-200 truncate">{r.student?.name ?? "—"}</p>
                            <p className="text-[11px] text-slate-500">{r.student?.nis}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={r.status === "Selesai" ? "green" : r.status === "Mengerjakan" ? "amber" : "slate"}>{r.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-xs">{r.submittedAt ?? "—"}</td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end items-center gap-2">
                          <input
                            key={`${r.id}-${r.score}`}
                            type="number"
                            min={0}
                            max={100}
                            defaultValue={r.score || ""}
                            onBlur={(e) => e.target.value !== "" && setScore(r, e.target.value)}
                            placeholder="—"
                            className="input w-20 text-center py-1.5"
                          />
                          <span className={`w-16 text-[11px] ${r.score >= kkm ? "text-emerald-300" : r.score > 0 ? "text-rose-300" : "text-slate-500"}`}>
                            {r.score > 0 ? (r.score >= kkm ? "Lulus" : "Remedial") : "Belum"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={async () => {
                            if (!(await confirmDialog({ title: `Hapus nilai ${r.student?.name ?? "siswa"}?`, message: "Siswa bisa mengerjakan ujian dari awal.", tone: "danger", confirmLabel: "Hapus" }))) return;
                            remove("examResults", r.id);
                            notify("Nilai dihapus. Siswa bisa mengerjakan ulang.");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 text-rose-300 px-2.5 py-1.5 text-[11px] hover:bg-rose-500/10"
                        >
                          <Trash2 size={12} /> Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {results.length === 0 && <EmptyState title="Belum ada peserta" description="Klik Kerjakan pada kartu ujian untuk memulai sesi peserta." />}
          </Card>

          {remedial.length > 0 && (
            <Card className="mt-5 p-5 animate-fadeUp">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-100 inline-flex items-center gap-2">
                    <RefreshCw size={14} className="text-amber-600" /> Remedial otomatis
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {remedial.length} siswa di bawah KKM {kkm}. Buat ujian remedial dengan soal yang sama, lalu jadwalkan ulang.
                  </p>
                </div>
                <Button onClick={createRemedial} className="shrink-0"><RefreshCw size={15} /> Buat ujian remedial</Button>
              </div>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                {remedial.map((r) => (
                  <div key={r.id} className="flex items-center gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/[0.05] px-3 py-2">
                    <AlertTriangle size={14} className="text-rose-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-200 truncate">{r.student?.name}</p>
                      <p className="text-[10px] text-slate-500">Nilai {r.score} · kurang {kkm - r.score} poin</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      ) : (
        <Card><EmptyState title="Belum ada ujian" description="Buat ujian baru untuk melihat hasil." /></Card>
      )}

      {/* Pengaturan ujian */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Ubah Ujian" : "Buat Ujian Baru"} wide>
        {editing && (
          <form onSubmit={submitExamForm} className="space-y-4">
            <Field label="Judul ujian (opsional)">
              <input className="input" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="Kosongkan untuk judul otomatis" />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Mata pelajaran">
                <select className="input" value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })}>
                  {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Paket soal dari bank">
                <select
                  className="input"
                  value={editing.packageId ?? ""}
                  onChange={(e) => {
                    const pkg = data.questionPackages.find((p) => p.id === e.target.value);
                    setEditing({
                      ...editing,
                      packageId: e.target.value,
                      subject: pkg?.subject ?? editing.subject,
                      level: pkg?.level ?? editing.level,
                      duration: pkg?.duration ? pkg.duration : editing.duration,
                    });
                  }}
                >
                  <option value="">Tanpa paket (susun manual)</option>
                  {data.questionPackages.map((p) => {
                    const count = data.bankQuestions.filter((q) => q.packageId === p.id).length;
                    return <option key={p.id} value={p.id}>{p.name} — {p.subject} · {p.level} · {count} soal</option>;
                  })}
                </select>
              </Field>
              <Field label="Jenjang sasaran (opsional)">
                <select className="input" value={editing.level ?? "Semua"} onChange={(e) => setEditing({ ...editing, level: e.target.value as Exam["level"] })}>
                  <option value="Semua">Semua jenjang</option>
                  <option value="Kelas 7">Kelas 7</option>
                  <option value="Kelas 8">Kelas 8</option>
                  <option value="Kelas 9">Kelas 9</option>
                </select>
              </Field>
              <Field label="Kelas peserta (kosongkan untuk semua kelas)">
                <div className="flex max-h-24 flex-wrap gap-2 overflow-y-auto rounded-xl border border-white/10 p-2">
                  {data.classes.map((c) => {
                    const on = (editing.classIds ?? []).includes(c.id);
                    return (
                      <label key={c.id} className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={(e) => {
                            const next = e.target.checked ? [...(editing.classIds ?? []), c.id] : (editing.classIds ?? []).filter((id) => id !== c.id);
                            setEditing({ ...editing, classIds: next, classId: next[0] ?? "" });
                          }}
                        />
                        {c.name}
                      </label>
                    );
                  })}
                </div>
              </Field>
              <Field label="Jenis ujian">
                <select className="input" value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value as Exam["type"] })}>
                  <option value="PTS">PTS</option>
                  <option value="PAS">PAS</option>
                  <option value="Ulangan Harian">Ulangan Harian</option>
                  <option value="Try Out">Try Out</option>
                </select>
              </Field>
              <Field label="Guru pengampu">
                <SearchSelect
                  value={editing.teacherId}
                  onChange={(v) => setEditing({ ...editing, teacherId: v })}
                  options={data.teachers.map((t) => ({ value: t.id, label: t.name, meta: t.subject }))}
                  placeholder="Pilih guru"
                  searchPlaceholder="Cari nama guru atau mapel…"
                />
              </Field>
              <Field label="Tanggal">
                <input type="date" className="input" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value, end: editing.end?.trim() ? editing.end : defaultExamEnd(e.target.value) })} />
              </Field>
              <Field label="Jam mulai">
                <input type="time" className="input" value={editing.start} onChange={(e) => setEditing({ ...editing, start: e.target.value, end: editing.end || addMinutes(e.target.value, editing.duration) })} />
              </Field>
              <Field label="Jam batas pengumpulan">
                <input type="time" className="input" value={editing.end || addMinutes(editing.start, editing.duration)} onChange={(e) => setEditing({ ...editing, end: e.target.value })} />
              </Field>
              <Field label="Durasi (menit)">
                <input type="number" min={10} step={5} className="input" value={editing.duration} onChange={(e) => setEditing({ ...editing, duration: Number(e.target.value) })} />
              </Field>
              <Field label="Batas hentikan ujian (menit)">
                <input type="number" min={1} step={1} className="input" value={editing.stopLimitMinutes ?? 20} onChange={(e) => setEditing({ ...editing, stopLimitMinutes: Number(e.target.value) })} />
              </Field>
              <Field label="KKM">
                <input type="number" min={0} max={100} className="input" value={editing.kkm ?? 75} onChange={(e) => setEditing({ ...editing, kkm: Number(e.target.value) })} />
              </Field>
              <Field label="Token peserta">
                <div className="flex gap-2">
                  <input className="input" value={editing.token} onChange={(e) => setEditing({ ...editing, token: e.target.value })} />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={async () => {
                      if (!(await confirmDialog({ title: "Ganti token ujian?", message: "Token lama tidak berlaku lagi.", confirmLabel: "Ganti token" }))) return;
                      setEditing({ ...editing, token: genExamToken() });
                    }}
                  >
                    <Lock size={14} />
                  </Button>
                </div>
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-sm text-slate-300">
                <input type="checkbox" checked={editing.shuffle ?? true} onChange={(e) => setEditing({ ...editing, shuffle: e.target.checked })} />
                Acak urutan soal
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-sm text-slate-300">
                <input type="checkbox" checked={editing.shuffleChoices ?? false} onChange={(e) => setEditing({ ...editing, shuffleChoices: e.target.checked })} />
                Acak urutan pilihan ganda
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-sm text-slate-300">
                <input type="checkbox" checked={editing.showResult ?? false} onChange={(e) => setEditing({ ...editing, showResult: e.target.checked })} />
                Tampilkan nilai ke peserta
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-sm text-slate-300">
                <input type="checkbox" checked={editing.repeat ?? false} onChange={(e) => setEditing({ ...editing, repeat: e.target.checked })} />
                Ulangi Ujian (akses penuh 00.01–23.59)
              </label>
              {editing.repeat && (
                <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-sm text-slate-300">
                  Sampai tanggal
                  <input type="date" className="input py-1" value={editing.repeatUntil ?? editing.date} onChange={(e) => setEditing({ ...editing, repeatUntil: e.target.value })} />
                </label>
              )}
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-sm text-slate-300">
                <input type="checkbox" checked={editing.examBrowserOnly ?? false} onChange={(e) => setEditing({ ...editing, examBrowserOnly: e.target.checked })} />
                Mode Exam Browser (tolak browser biasa)
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-sm text-slate-300">
                <input type="checkbox" checked={editing.antiCheat ?? false} onChange={(e) => setEditing({ ...editing, antiCheat: e.target.checked })} />
                Mode Anti-Curang
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-sm text-slate-300">
                Batas keluar-masuk
                <input type="number" min={0} className="input w-20 py-1" value={editing.maxExits ?? 0} onChange={(e) => setEditing({ ...editing, maxExits: Math.max(0, Number(e.target.value) || 0) })} />
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-sm text-slate-300">
                <input type="checkbox" checked={editing.forbidCopy !== false} onChange={(e) => setEditing({ ...editing, forbidCopy: e.target.checked })} />
                Proteksi anti copy-paste
              </label>
            </div>

            <p className="text-[11px] text-slate-500">
              Pilih paket bank soal agar soal otomatis dimuat ke ujian. Buka tombol “Soal” pada kartu ujian untuk memeriksa butir soal.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button type="submit">Simpan Ujian</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Kerjakan ujian */}
      <Modal
        open={!!takeExam}
        onClose={() => setTakeExam(null)}
        title="Kerjakan Ujian"
        subtitle={takeExam ? `${takeExam.title} · token ${takeExam.token}` : undefined}
        wide
      >
        {takeExam && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
              <div className="flex-1">
                <Field label="Peserta">
                  <SearchSelect
                    value={takeStudentId}
                    onChange={setTakeStudentId}
                    options={studentsForExam(takeExam)
                      .map((s) => ({ value: s.id, label: s.name, meta: s.nis }))}
                    placeholder="Pilih siswa"
                    searchPlaceholder="Cari nama atau NIS…"
                  />
                </Field>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-gold-500/25 bg-gold-500/[0.08] px-4 py-2.5">
                <Timer size={15} className="text-gold-300" />
                <span className="text-sm text-gold-200 font-medium tabular-nums">{fmtTime(remaining)}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 mb-2">
              {takeList.map((question, i) => (
                <button key={question.id} type="button" onClick={() => document.getElementById(`take-q-${question.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
                  className="h-7 w-7 rounded-lg border border-white/10 text-[11px] text-slate-300 hover:bg-white/[0.05]">
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="max-h-[52vh] overflow-y-auto space-y-3 pr-1">
              {takeList.map((question, i) => {
                const given = answers[question.id] ?? "";
                return (
                  <div key={question.id} id={`take-q-${question.id}`} className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] text-slate-500">Soal {i + 1}</span>
                      <Badge tone="slate">{question.type}</Badge>
                      <span className="text-[11px] text-slate-500">{question.points} poin</span>
                    </div>
                    <p className="text-sm text-slate-200 mt-2 whitespace-pre-wrap"><RichText text={question.text} /></p>
                    {question.image && <img src={question.image} alt="Gambar soal" className="mt-2 max-h-40 rounded-lg border border-white/10 object-contain" />}

                    {question.type === "Pilihan Ganda" && (
                      <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {(takeExam?.shuffleChoices ? shuffledOrder(question.id, takeStudentId, takeExam?.id ?? "", question.options.length) : question.options.map((_, i) => i)).map((origIdx, displayIdx) => (
                          <button key={displayIdx} onClick={() => setAnswer(question.id, letters[origIdx])}
                            className={`text-left text-xs rounded-lg border px-3 py-2 ${given === letters[origIdx] ? "border-gold-500/40 bg-gold-500/10 text-gold-200" : "border-white/10 text-slate-300 hover:bg-white/[0.05]"}`}>
                            <span className="font-semibold mr-1.5">{letters[displayIdx]}.</span>{question.options[origIdx]}
                          </button>
                        ))}
                      </div>
                    )}

                    {question.type === "PG Kompleks" && (
                      <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {(takeExam?.shuffleChoices ? shuffledOrder(question.id, takeStudentId, takeExam?.id ?? "", question.options.length) : question.options.map((_, i) => i)).map((origIdx, displayIdx) => {
                          const on = given.split("|").includes(letters[origIdx]);
                          return (
                            <button key={displayIdx} onClick={() => toggleComplex(question.id, letters[origIdx])}
                              className={`text-left text-xs rounded-lg border px-3 py-2 ${on ? "border-gold-500/40 bg-gold-500/10 text-gold-200" : "border-white/10 text-slate-300 hover:bg-white/[0.05]"}`}>
                              <span className="font-semibold mr-1.5">{letters[displayIdx]}.</span>{question.options[origIdx]}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {question.type === "Benar/Salah" && (
                      <div className="mt-2.5 flex gap-2">
                        {["Benar", "Salah"].map((v) => (
                          <button key={v} onClick={() => setAnswer(question.id, v)}
                            className={`rounded-lg border px-3 py-1.5 text-xs ${given === v ? "border-gold-500/40 bg-gold-500/10 text-gold-200" : "border-white/10 text-slate-300"}`}>
                            {v}
                          </button>
                        ))}
                      </div>
                    )}

                    {question.type === "Isian Singkat" && (
                      <input className="input mt-2.5" value={given} onChange={(e) => setAnswer(question.id, e.target.value)} placeholder="Tulis jawaban singkat…" />
                    )}

                    {question.type === "Uraian" && (
                      <textarea className="input mt-2.5 min-h-[90px]" value={given} onChange={(e) => setAnswer(question.id, e.target.value)} placeholder="Tulis jawaban uraian…" />
                    )}
                  </div>
                );
              })}
              {takeList.length === 0 && (
                <EmptyState title="Bank soal kosong" description="Tambahkan soal melalui tombol Soal pada kartu ujian." />
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-slate-500 inline-flex items-center gap-1.5">
                <CircleDot size={12} /> Uraian dikoreksi manual oleh guru di tab Hasil &amp; Nilai.
              </p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setTakeExam(null)}>Batal</Button>
                <Button onClick={submitTake}><CheckCircle2 size={15} /> Kumpulkan</Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
