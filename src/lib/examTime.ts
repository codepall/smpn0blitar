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

/** True bila tanggal dan jam mulai ujian sudah lewat. */
export const examStartPassed = (exam: Exam, now = jakartaNow()) =>
  Boolean(exam.date && exam.start) && `${now.date} ${now.time}` >= `${exam.date} ${exam.start}`;

/**
 * Status yang berlaku saat ini. Ujian terjadwal otomatis berjalan
 * begitu tanggal dan jam mulainya tiba.
 */
export const examStatusNow = (exam: Exam, now = jakartaNow()): ExamStatus => {
  if (exam.status === "Draft" || exam.status === "Selesai") return exam.status;
  if (exam.status === "Terjadwal" && exam.date === now.date && examStartPassed(exam, now)) {
    return "Berlangsung";
  }
  return exam.status;
};

/** Ujian boleh dikerjakan, walau status di database masih Terjadwal. */
export const examOpen = (exam: Exam, now = jakartaNow()) => examStatusNow(exam, now) === "Berlangsung";
