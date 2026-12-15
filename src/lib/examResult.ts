import type { AppData, Exam, ExamQuestion, ExamResult, QuestionPackage, ScoringFormat, ScoringWeights } from "../types";
import { examEndMs, examStatusNow, jakartaNow } from "./examTime";

const sameChoice = (a: string, b: string) =>
  a.split("|").filter(Boolean).sort().join("|") === b.split("|").filter(Boolean).sort().join("|");

/** Hitung nilai dari jawaban siswa, sama seperti saat siswa menekan Kumpulkan. */
export const gradeAnswers = (
  questions: ExamQuestion[],
  answers: Record<string, string>,
  config?: { format?: ScoringFormat; weights?: ScoringWeights },
) => {
  const format = config?.format ?? "Standar";
  const weights = config?.weights;
  const weightFor = (type: ExamQuestion["type"]) => {
    if (!weights) return undefined;
    if (type === "Pilihan Ganda") return weights.pg;
    if (type === "PG Kompleks") return weights.pgKompleks;
    if (type === "Benar/Salah") return weights.benarSalah;
    if (type === "Isian Singkat") return weights.isian;
    if (type === "Uraian") return weights.uraian;
    return undefined;
  };

  const isCorrect = (q: ExamQuestion) => {
    const given = (answers[q.id] ?? "").trim();
    if (!given) return false;
    if (q.type === "PG Kompleks") return sameChoice(given, q.answer);
    if (q.type === "Pilihan Ganda" || q.type === "Benar/Salah") return given === q.answer;
    if (q.type === "Isian Singkat") return given.toLowerCase() === q.answer.trim().toLowerCase();
    return false;
  };

  if (format === "SNMPTN") {
    let raw = 0;
    questions.forEach((q) => {
      if (q.type === "Uraian") return;
      const given = (answers[q.id] ?? "").trim();
      if (!given) return;
      raw += isCorrect(q) ? 4 : -1;
    });
    const max = Math.max(1, questions.filter((q) => q.type !== "Uraian").length * 4);
    return { score: Math.max(0, Math.round((raw / max) * 100)), raw };
  }

  if (format === "IRT") {
    let earned = 0;
    let total = 0;
    questions.forEach((q) => {
      if (q.type === "Uraian") return;
      const bobot = Math.min(5, Math.max(1, Math.round(q.irtScore ?? 1)));
      total += bobot;
      if (isCorrect(q)) earned += bobot;
    });
    return { score: total ? Math.round((earned / total) * 100) : 0 };
  }

  const hasWeights = Boolean(weights && Object.values(weights).some((v) => typeof v === "number"));
  if (hasWeights) {
    let earned = 0;
    let totalWeight = 0;
    const types: ExamQuestion["type"][] = ["Pilihan Ganda", "PG Kompleks", "Benar/Salah", "Isian Singkat", "Uraian"];
    types.forEach((type) => {
      const list = questions.filter((q) => q.type === type);
      if (list.length === 0) return;
      const w = weightFor(type) ?? 0;
      if (w <= 0) return;
      totalWeight += w;
      const earnedQ = list.filter(isCorrect).length;
      earned += (earnedQ / list.length) * w;
    });
    return { score: totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0 };
  }

  const total = questions.reduce((a, q) => a + q.points, 0);
  let earned = 0;
  questions.forEach((q) => {
    if (!isCorrect(q)) return;
    if (q.type === "Isian Singkat") earned += q.points;
    else if (q.type !== "Uraian") earned += q.points;
  });
  return { score: total ? Math.round((earned / total) * 100) : 0 };
};

const scoringConfig = (data: AppData, exam: Exam): { format?: ScoringFormat; weights?: ScoringWeights } => {
  const pkg: QuestionPackage | undefined = data.questionPackages.find((p) => p.id === exam.packageId);
  return { format: pkg?.scoringFormat ?? "Standar", weights: pkg?.weights };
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
    const { score } = gradeAnswers(questionsByExam.get(exam.id) ?? [], answers, scoringConfig(data, exam));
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
