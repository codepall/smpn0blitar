import type { Exam, ExamStatus } from "../types";

/** Tanggal dan jam sekarang menurut zona waktu sekolah (WIB). */
export const jakartaNow = (now = new Date()) => {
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

const startKey = (exam: Exam) => {
  if (!exam.date) return "";
  // Ruang Ujian Berulang: akses penuh 00.01–23.59, jam spesifik tidak berlaku.
  if (exam.repeat) return `${exam.date} 00:01`;
  return exam.start ? `${exam.date} ${exam.start}` : "";
};
const endKey = (exam: Exam) => {
  if (exam.repeat) return exam.date ? `${exam.repeatUntil || exam.date} 23:59` : "";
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

/**
 * Status menurut jadwal saja, tanpa mempertahankan status tersimpan.
 * Dipakai saat jadwal ujian diubah agar status langsung mengikuti waktu baru.
 * Draft tetap Draft karena belum diterbitkan.
 */
export const examStatusBySchedule = (exam: Exam, now = jakartaNow()): ExamStatus => {
  if (exam.status === "Draft") return "Draft";
  if (examEndPassed(exam, now)) return "Selesai";
  if (examStartPassed(exam, now)) return "Berlangsung";
  return "Terjadwal";
};

/** Batas pengumpulan ujian dalam milidetik (WIB), atau null bila jadwal belum diisi. */
export const examEndMs = (exam: Exam): number | null => {
  const key = endKey(exam);
  if (!key) return null;
  const [date, time] = key.split(" ");
  const ms = Date.parse(`${date}T${time}:00+07:00`);
  return Number.isNaN(ms) ? null : ms;
};

/**
 * Sisa waktu siswa dalam detik: durasi ujian dari waktu mulai siswa,
 * tetapi tidak boleh melewati batas pengumpulan ujian.
 */
export const examRemainingSeconds = (exam: Exam, startedAt: string, nowMs = Date.now()) => {
  const startMs = new Date(startedAt).getTime();
  const elapsed = Number.isNaN(startMs) ? 0 : (nowMs - startMs) / 1000;
  const durationLeft = exam.duration ? exam.duration * 60 - Math.floor(elapsed) : Infinity;
  const end = examEndMs(exam);
  const endLeft = end == null ? Infinity : Math.floor((end - nowMs) / 1000);
  return Math.max(0, Math.min(durationLeft, endLeft));
};

/** Ujian boleh dikerjakan, walau status di database masih Terjadwal. */
export const examOpen = (exam: Exam, now = jakartaNow()) => examStatusNow(exam, now) === "Berlangsung";

/** Kode/token ujian baru tampil pada tanggal pelaksanaan. */
export const examTokenVisible = (exam: Exam, now = jakartaNow()) =>
  Boolean(exam.date) && now.date >= exam.date && exam.status !== "Draft";

/** Kelas/jenjang siswa cocok dengan peserta ujian (kosong berarti semua siswa). */
export const examMatchesStudent = (
  exam: Exam,
  student: { classId?: string } | null | undefined,
  classes: { id: string; name: string }[],
) => {
  if (!student) return false;
  const ids = exam.classIds?.length ? exam.classIds : exam.classId ? [exam.classId] : [];
  if (ids.length > 0 && !ids.includes(student.classId ?? "")) return false;
  if (exam.level && exam.level !== "Semua") {
    const cls = classes.find((c) => c.id === student.classId);
    if (cls && !cls.name.includes(exam.level.replace("Kelas ", ""))) return false;
  }
  return true;
};

/**
 * Urutan soal yang diacak secara stabil untuk tiap siswa dan ujian.
 * Urutan sama setiap kali dibuka/dimuat ulang, tetapi berbeda antar siswa.
 */
export const shuffledQuestions = <T extends { id: string }>(
  list: T[],
  examId: string,
  studentId: string,
  enabled: boolean,
) => {
  if (!enabled) return list;
  const arr = [...list];
  const seedStr = `${examId}|${studentId}|soal`;
  let s = 0;
  for (let i = 0; i < seedStr.length; i++) s = (s * 31 + seedStr.charCodeAt(i)) >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

/** True bila catatan keluar-masuk siswa melebihi batas ujian ditambah kuota +Limit. */
export const examResultBlocked = (
  result: { exitCount?: number; extraLimit?: number } | null | undefined,
  maxExits: number | undefined,
) => {
  if (!result) return false;
  const max = maxExits ?? 0;
  return max > 0 && (result.exitCount ?? 0) > max + (result.extraLimit ?? 0);
};

/** Aplikasi Exam Browser dikenali dari penanda di User-Agent atau mode aplikasi mandiri. */
export const isExamBrowser = () => {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const standalone = typeof window !== "undefined" && window.matchMedia?.("(display-mode: standalone)")?.matches;
  return /ExamBrowser|SafeExamBrowser|SEB\//i.test(ua) || Boolean(standalone);
};
