import type { Day } from "../types";

export type BellKind = "jp" | "break" | "event";

export interface BellRow {
  kind: BellKind;
  no?: number;
  start: string;
  end: string;
  label: string;
}

/**
 * Jam pelajaran UPT SP SMPN 0 Blitar, Tahun Pelajaran 2026/2027.
 * Sumber: lampiran jadwal sekolah.
 */
export const BELL: Record<Day, BellRow[]> = {
  Senin: [
    { kind: "event", start: "06:50", end: "07:00", label: "Siswa Datang" },
    { kind: "event", start: "07:00", end: "08:00", label: "Upacara Bendera" },
    { kind: "jp", no: 1, start: "08:00", end: "08:35", label: "KBM" },
    { kind: "jp", no: 2, start: "08:35", end: "09:10", label: "KBM" },
    { kind: "break", start: "09:10", end: "09:30", label: "MBG" },
    { kind: "jp", no: 3, start: "09:30", end: "10:00", label: "KBM" },
    { kind: "jp", no: 4, start: "10:00", end: "10:30", label: "KBM" },
    { kind: "jp", no: 5, start: "10:30", end: "11:00", label: "KBM" },
    { kind: "break", start: "11:00", end: "11:30", label: "Istirahat" },
    { kind: "jp", no: 6, start: "11:30", end: "12:00", label: "KBM" },
    { kind: "jp", no: 7, start: "12:00", end: "12:30", label: "KBM" },
    { kind: "event", start: "12:30", end: "12:55", label: "SAPAWALI" },
    { kind: "event", start: "12:55", end: "13:00", label: "Bersih-bersih" },
    { kind: "event", start: "13:00", end: "13:00", label: "Siswa Pulang" },
  ],
  Selasa: [
    { kind: "event", start: "06:50", end: "07:00", label: "Siswa Datang" },
    { kind: "event", start: "07:00", end: "07:05", label: "Indonesia Raya, Mars, Pramuka, Janji Siswa" },
    { kind: "jp", no: 1, start: "07:05", end: "07:40", label: "KBM" },
    { kind: "jp", no: 2, start: "07:40", end: "08:15", label: "KBM" },
    { kind: "jp", no: 3, start: "08:15", end: "08:50", label: "KBM" },
    { kind: "break", start: "08:50", end: "09:10", label: "MBG" },
    { kind: "jp", no: 4, start: "09:10", end: "09:45", label: "KBM" },
    { kind: "jp", no: 5, start: "09:45", end: "10:20", label: "KBM" },
    { kind: "jp", no: 6, start: "10:20", end: "10:55", label: "KBM" },
    { kind: "break", start: "10:55", end: "11:20", label: "Istirahat" },
    { kind: "jp", no: 7, start: "11:20", end: "11:55", label: "KBM" },
    { kind: "jp", no: 8, start: "11:55", end: "12:30", label: "KBM" },
    { kind: "event", start: "12:30", end: "12:55", label: "Ibadah / Literasi / Numerasi" },
    { kind: "event", start: "12:55", end: "13:00", label: "Bersih-bersih" },
    { kind: "event", start: "13:00", end: "13:00", label: "Siswa Pulang" },
  ],
  Rabu: [
    { kind: "event", start: "06:50", end: "07:00", label: "Siswa Datang" },
    { kind: "event", start: "07:00", end: "07:05", label: "Indonesia Raya, Mars, Pramuka, Janji Siswa" },
    { kind: "jp", no: 1, start: "07:05", end: "07:40", label: "KBM" },
    { kind: "jp", no: 2, start: "07:40", end: "08:15", label: "KBM" },
    { kind: "jp", no: 3, start: "08:15", end: "08:50", label: "KBM" },
    { kind: "break", start: "08:50", end: "09:10", label: "MBG" },
    { kind: "jp", no: 4, start: "09:10", end: "09:45", label: "KBM" },
    { kind: "jp", no: 5, start: "09:45", end: "10:20", label: "KBM" },
    { kind: "jp", no: 6, start: "10:20", end: "10:55", label: "KBM" },
    { kind: "break", start: "10:55", end: "11:20", label: "Istirahat" },
    { kind: "jp", no: 7, start: "11:20", end: "11:55", label: "KBM" },
    { kind: "jp", no: 8, start: "11:55", end: "12:30", label: "KBM" },
    { kind: "event", start: "12:30", end: "12:55", label: "Ibadah / Literasi / Numerasi" },
    { kind: "event", start: "12:55", end: "13:00", label: "Bersih-bersih" },
    { kind: "event", start: "13:00", end: "13:00", label: "Siswa Pulang" },
  ],
  Kamis: [
    { kind: "event", start: "06:50", end: "07:00", label: "Siswa Datang" },
    { kind: "event", start: "07:00", end: "07:05", label: "Indonesia Raya, Mars, Pramuka, Janji Siswa" },
    { kind: "jp", no: 1, start: "07:05", end: "07:40", label: "KBM" },
    { kind: "jp", no: 2, start: "07:40", end: "08:15", label: "KBM" },
    { kind: "jp", no: 3, start: "08:15", end: "08:50", label: "KBM" },
    { kind: "break", start: "08:50", end: "09:10", label: "MBG" },
    { kind: "jp", no: 4, start: "09:10", end: "09:45", label: "KBM" },
    { kind: "jp", no: 5, start: "09:45", end: "10:20", label: "KBM" },
    { kind: "jp", no: 6, start: "10:20", end: "10:55", label: "KBM" },
    { kind: "break", start: "10:55", end: "11:20", label: "Istirahat" },
    { kind: "jp", no: 7, start: "11:20", end: "11:55", label: "KBM" },
    { kind: "jp", no: 8, start: "11:55", end: "12:30", label: "KBM" },
    { kind: "event", start: "12:30", end: "12:55", label: "Ibadah / Literasi / Numerasi" },
    { kind: "event", start: "12:55", end: "13:00", label: "Bersih-bersih" },
    { kind: "event", start: "13:00", end: "13:00", label: "Siswa Pulang" },
  ],
  Jumat: [
    { kind: "event", start: "06:50", end: "07:00", label: "Siswa Datang" },
    { kind: "event", start: "07:00", end: "07:05", label: "Indonesia Raya, Mars, Pramuka, Janji Siswa" },
    { kind: "event", start: "07:05", end: "07:25", label: "Kegiatan Keagamaan" },
    { kind: "jp", no: 1, start: "07:25", end: "08:00", label: "KBM" },
    { kind: "jp", no: 2, start: "08:00", end: "08:35", label: "KBM" },
    { kind: "jp", no: 3, start: "08:35", end: "09:10", label: "KBM" },
    { kind: "break", start: "09:10", end: "09:30", label: "MBG" },
    { kind: "break", start: "09:30", end: "09:50", label: "Istirahat" },
    { kind: "jp", no: 4, start: "09:50", end: "10:25", label: "KBM" },
    { kind: "jp", no: 5, start: "10:25", end: "10:55", label: "KBM" },
    { kind: "event", start: "10:55", end: "11:00", label: "Bersih-bersih" },
    { kind: "event", start: "11:00", end: "11:00", label: "Siswa Pulang" },
  ],
  Sabtu: [
    { kind: "event", start: "06:50", end: "07:00", label: "Siswa Datang" },
    { kind: "event", start: "07:00", end: "07:05", label: "Indonesia Raya, Mars, Pramuka, Janji Siswa" },
    { kind: "event", start: "07:05", end: "07:25", label: "Literasi Bahasa Jawa" },
    { kind: "event", start: "07:25", end: "08:00", label: "SCGC - Senam" },
    { kind: "jp", no: 1, start: "08:00", end: "08:35", label: "KBM" },
    { kind: "jp", no: 2, start: "08:35", end: "09:10", label: "KBM" },
    { kind: "jp", no: 3, start: "09:10", end: "09:45", label: "KBM" },
    { kind: "break", start: "09:45", end: "10:15", label: "Istirahat" },
    { kind: "jp", no: 4, start: "10:15", end: "10:50", label: "KBM" },
    { kind: "jp", no: 5, start: "10:50", end: "11:25", label: "KBM" },
    { kind: "jp", no: 6, start: "11:25", end: "12:00", label: "KBM" },
    { kind: "event", start: "12:00", end: "12:00", label: "Siswa Pulang / Ekstrakurikuler" },
  ],
};

export const DAYS: Day[] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export const slotsForDay = (day: Day) => BELL[day].filter((r) => r.kind === "jp");

export const daySlotCount = (day: Day) => slotsForDay(day).length;

/** Jam pulang sekolah untuk hari tersebut. */
export const goHomeTime = (day: Day) => {
  const rows = BELL[day];
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i].label.startsWith("Siswa Pulang")) return rows[i].start;
  }
  return "13:00";
};

export const arrivalTime = "06:50";

export const dayOfDate = (iso: string): Day | null => {
  const index = new Date(iso + "T00:00:00").getDay();
  return (["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as Day[])[index === 0 ? 6 : index - 1] ?? null;
};
