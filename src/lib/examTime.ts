import type { Exam, ExamStatus } from "../types";

/** Tanggal dan jam sekarang menurut zona waktu sekolah (WIB). */
export const jakartaNow = () => {
  const now = new Date();
  return {
    date: now.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }),
    time: now.toLocaleTimeString("en-GB", {
      timeZone: "Asia/Jakarta",
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
};

const addMinutes = (time: string, minutes: number) => {
  const [h, m] = time.split(":").map(Number);
  const total = (h || 0) * 60 + (m || 0) + minutes;
  const hh = Math.floor(total / 60) % 24;
  const mm = ((total % 60) + 60) % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};

/** Jam batas ujian: isian batas pengumpulan, atau jam mulai + durasi. */
export const examEndTime = (exam: Exam) => {
  const end = exam.end?.trim();
  if (end) return end;
  if (!exam.start) return "";
  return addMinutes(exam.start, exam.duration || 0);
};

const startKey = (exam: Exam) => (exam.date && exam.start ? `${exam.date} ${exam.start}` : "");
const endKey = (exam: Exam) => {
  const end = examEndTime(exam);
  if (!exam.date || !end) return "";
  // Ujian yang melewati tengah malam: batas jatuh pada hari berikutnya.
  if (exam.start && end < exam.start) {
    const next = new Date(`${exam.date}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    return `${next.toISOString().slice(0, 10)} ${end}`;
  }
  return `${exam.date} ${end}`;
};

/** True bila tanggal dan jam mulai ujian sudah lewat. */
export const examStartPassed = (exam: Exam, now = jakartaNow()) =>
  Boolean(startKey(exam)) && `${now.date} ${now.time}` >= startKey(exam);

/** True bila batas pengumpulan ujian sudah lewat. */
export const examEndPassed = (exam: Exam, now = jakartaNow()) =>
  Boolean(endKey(exam)) && `${now.date} ${now.time}` >= endKey(exam);

/**
 * Status yang berlaku saat ini, dihitung dari tanggal dan jam WIB.
 * - Sebelum jam mulai: status tersimpan (Terjadwal, atau Berlangsung bila guru membuka lebih awal).
 * - Mulai tiba: Berlangsung.
 * - Batas pengumpulan lewat: Selesai.
 * Draft dan Selesai yang dipilih manual tidak diubah.
 */
export const examStatusNow = (exam: Exam, now = jakartaNow()): ExamStatus => {
  if (exam.status === "Draft" || exam.status === "Selesai") return exam.status;
  if (examEndPassed(exam, now)) return "Selesai";
  if (examStartPassed(exam, now)) return "Berlangsung";
  return exam.status;
};

/** Ujian boleh dikerjakan, walau status di database masih Terjadwal. */
export const examOpen = (exam: Exam, now = jakartaNow()) => examStatusNow(exam, now) === "Berlangsung";
