import type { AppData, Exam, ExamQuestion, ExamResult } from "../types";
import { examEndMs, examStatusNow, jakartaNow } from "./examTime";

const sameChoice = (a: string, b: string) =>
  a.split("|").filter(Boolean).sort().join("|") === b.split("|").filter(Boolean).sort().join("|");

/** Hitung nilai dari jawaban siswa, sama seperti saat siswa menekan Kumpulkan. */
export const gradeAnswers = (questions: ExamQuestion[], answers: Record<string, string>) => {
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

/** Format waktu WIB: "YYYY-MM-DD HH:mm". */
export const formatJakartaDateTime = (ms = Date.now()) => {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(ms));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
};

const resultDeadlineMs = (exam: Exam, result: ExamResult, nowMs: number): number | null => {
  let deadline = examEndMs(exam);
  if (result.startedAt && exam.duration) {
    const startMs = new Date(result.startedAt).getTime();
    if (!Number.isNaN(startMs)) {
      const durationEnd = startMs + exam.duration * 60_000;
      deadline = deadline == null ? durationEnd : Math.min(deadline, durationEnd);
    }
  }
  // Guru menutup ujian lebih awal (status Selesai manual): kumpulkan saat itu juga.
  const now = jakartaNow(new Date(nowMs));
  if (exam.status === "Selesai" || examStatusNow(exam, now) === "Selesai") {
    deadline = deadline == null ? nowMs : Math.min(deadline, nowMs);
  }
  return deadline;
};

/**
 * Kumpulkan otomatis semua jawaban yang masih "Mengerjakan" padahal batas
 * waktunya (batas akhir ujian atau durasi dari waktu mulai) sudah lewat.
 * Mengembalikan data baru bila ada yang diubah.
 */
export const finalizeExpiredExamResults = (data: AppData, nowMs = Date.now()) => {
  const examById = new Map(data.exams.map((e) => [e.id, e]));
  const questionsByExam = new Map<string, ExamQuestion[]>();
  data.examQuestions.forEach((q) => {
    const list = questionsByExam.get(q.examId) ?? [];
    list.push(q);
    questionsByExam.set(q.examId, list);
  });

  let changed = false;
  const examResults = data.examResults.map((r) => {
    if (r.status !== "Mengerjakan") return r;
    const exam = examById.get(r.examId);
    if (!exam) return r;
    const deadline = resultDeadlineMs(exam, r, nowMs);
    if (deadline == null || nowMs < deadline) return r;
    const answers = r.answers ?? {};
    const { score } = gradeAnswers(questionsByExam.get(exam.id) ?? [], answers);
    changed = true;
    return {
      ...r,
      score,
      status: "Selesai" as const,
      submittedAt: formatJakartaDateTime(deadline),
      answers,
    };
  });

  return { data: changed ? { ...data, examResults } : data, changed };
};
