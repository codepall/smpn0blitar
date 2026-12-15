export type Gender = "L" | "P";

export interface Student {
  id: string;
  nis: string;
  /** NISN 10 digit, dipakai sebagai username akun siswa. */
  nisn?: string;
  name: string;
  gender: Gender;
  classId: string;
  birthDate: string;
  phone: string;
  address: string;
  parentName: string;
  status: "Aktif" | "Lulus" | "Pindah" | "Cuti";
  joined: string;
  /** Guru wali yang mendampingi siswa sampai lulus. */
  mentorId?: string;
}

export interface Teacher {
  id: string;
  nip: string;
  name: string;
  gender: Gender;
  subject: string;
  phone: string;
  email: string;
  status: "Aktif" | "Cuti" | "Pensiun";
  joined: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  level: string;
  homeroomId: string;
  room: string;
  capacity: number;
}

export interface ScheduleItem {
  id: string;
  classId: string;
  day: Day;
  start: string;
  end: string;
  subject: string;
  teacherId: string;
  room: string;
}

export type Day = "Senin" | "Selasa" | "Rabu" | "Kamis" | "Jumat" | "Sabtu";

export interface Grade {
  id: string;
  studentId: string;
  subject: string;
  semester: string;
  assignment: number;
  midterm: number;
  final: number;
}

export type AttendanceStatus = "Hadir" | "Izin" | "Sakit" | "Alpa";

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string;
  status: AttendanceStatus;
  note: string;
}

export type InvoiceStatus = "Lunas" | "Menunggu" | "Tunggakan";

export interface Invoice {
  id: string;
  studentId: string;
  month: string;
  amount: number;
  status: InvoiceStatus;
  dueDate: string;
  paidAt: string | null;
  type: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  category: string;
  code: string;
  stock: number;
  borrowed: number;
  /** Nama file PDF buku digital. */
  pdfName?: string;
  /** Isi PDF sebagai data URL (base64). */
  pdfData?: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  date: string;
  category: "Akademik" | "Kegiatan" | "Penting" | "Umum";
  pinned: boolean;
  author: string;
}

export interface SchoolProfile {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  headmaster: string;
  accreditation: string;
  academicYear: string;
  semester: string;
}

export interface CanteenItem {
  id: string;
  name: string;
  category: "Makanan" | "Minuman" | "Snack";
  price: number;
  stock: number;
  sold: number;
}

export interface CanteenSale {
  id: string;
  itemId: string;
  studentId: string;
  qty: number;
  total: number;
  date: string;
  method: "Tunai" | "Saldo" | "QRIS";
}

export interface Medicine {
  id: string;
  name: string;
  unit: string;
  stock: number;
  minStock: number;
}

export interface HealthVisit {
  id: string;
  studentId: string;
  date: string;
  complaint: string;
  treatment: string;
  medicine: string;
  officer: string;
  status: "Dirawat" | "Selesai" | "Rujukan";
  note: string;
}

export type UserRole =
  | "Admin"
  | "Kepala Sekolah"
  | "Guru"
  | "Bendahara"
  | "Petugas Kantin"
  | "Petugas UKS"
  | "Murid";

export interface UserAccount {
  id: string;
  name: string;
  /** Email staf. Boleh kosong untuk akun siswa. */
  email: string;
  role: UserRole;
  status: "Aktif" | "Nonaktif";
  lastLogin: string | null;
  /** Username login portal. Siswa memakai NISN. */
  username?: string;
  /** Kata sandi portal. Bawaan 12345678. */
  password?: string;
  /** Layanan yang boleh dibuka akun ini. */
  services?: string[];
  /** Kelas yang boleh diakses akun ini. */
  classIds?: string[];
  /** Id siswa untuk akun siswa. */
  studentId?: string;
  /** Perangkat yang sedang aktif (proteksi single-device login). */
  activeDeviceId?: string;
  activeDeviceAt?: string;
}

/** Paket soal di bank soal. Satu paket punya satu mapel dan satu jenjang. */
export interface QuestionPackage {
  id: string;
  name: string;
  subject: string;
  level: "Kelas 7" | "Kelas 8" | "Kelas 9";
  /** Tujuan atau keterangan singkat paket. */
  description: string;
  createdAt: string;
  /** Durasi pengerjaan (menit) yang diwarisi ruang ujian dari paket ini. */
  duration?: number;
  /** Format penilaian paket. */
  scoringFormat?: ScoringFormat;
  /** Bobot persentase tiap tipe soal untuk format Standar. */
  weights?: ScoringWeights;
}

export type ScoringFormat = "Standar" | "SNMPTN" | "IRT";
export interface ScoringWeights {
  pg?: number;
  pgKompleks?: number;
  benarSalah?: number;
  isian?: number;
  uraian?: number;
}

export type ExamStatus = "Draft" | "Terjadwal" | "Berlangsung" | "Selesai";

export interface Exam {
  id: string;
  title: string;
  subject: string;
  /** Kelas peserta (opsional). Kosong berarti semua siswa aktif boleh masuk dengan token. */
  classId?: string;
  /** Kelas peserta ujian. Boleh lebih dari satu. Kosong berarti semua siswa aktif. */
  classIds?: string[];
  /** Jenjang sasaran ujian (opsional). */
  level?: "Kelas 7" | "Kelas 8" | "Kelas 9" | "Semua";
  type: "PTS" | "PAS" | "Ulangan Harian" | "Try Out";
  date: string;
  start: string;
  /** Jam batas pengumpulan ujian. */
  end?: string;
  duration: number;
  questions: number;
  status: ExamStatus;
  token: string;
  teacherId: string;
  /** KKM ujian. Bawaan 75. */
  kkm?: number;
  /** Acak urutan soal untuk setiap peserta. */
  shuffle?: boolean;
  /** Acak urutan pilihan ganda untuk setiap peserta. */
  shuffleChoices?: boolean;
  /** Tampilkan nilai ke peserta setelah dikumpulkan. */
  showResult?: boolean;
  /** Paket bank soal yang dipakai ujian ini. */
  packageId?: string;
  /** Ujian diarsipkan: disembunyikan seperti dihapus, tetapi bisa dipulihkan. */
  archived?: boolean;
  /** Batas sisa waktu (menit) agar tombol Hentikan Ujian aktif. Bawaan 20. */
  stopLimitMinutes?: number;
  /** Ruang Ujian Berulang: akses penuh 00.01–23.59 dari tanggal sampai repeatUntil. */
  repeat?: boolean;
  repeatUntil?: string;
  /** Wajib dibuka dengan aplikasi Exam Browser. */
  examBrowserOnly?: boolean;
  /** Mode anti-curang: hitung keluar-masuk layar ujian. */
  antiCheat?: boolean;
  /** Batas keluar-masuk sebelum siswa diblokir. Kosong/0 berarti tanpa batas. */
  maxExits?: number;
  /** Cegah salin teks soal. Bawaan aktif. */
  forbidCopy?: boolean;
}

export type QuestionType = "Pilihan Ganda" | "PG Kompleks" | "Benar/Salah" | "Isian Singkat" | "Uraian";

export interface ExamQuestion {
  id: string;
  examId: string;
  type: QuestionType;
  /** Jenjang soal. */
  level?: "Kelas 7" | "Kelas 8" | "Kelas 9";
  text: string;
  /** Pilihan jawaban untuk Pilihan Ganda dan PG Kompleks. */
  options: string[];
  /** Gambar pendukung soal (data URL), opsional. */
  image?: string;
  /** Gambar pendukung tiap pilihan (data URL), opsional. */
  optionImages?: string[];
  /** Kunci jawaban: huruf (A–E), "A|C" untuk PG kompleks, "Benar"/"Salah", atau teks untuk isian. */
  answer: string;
  points: number;
  explanation?: string;
  /** Skor per butir 1–5 untuk format IRT. */
  irtScore?: number;
}

export interface ExamResult {
  id: string;
  examId: string;
  studentId: string;
  score: number;
  status: "Selesai" | "Mengerjakan" | "Belum";
  submittedAt: string | null;
  /** Waktu mulai pengerjaan (ISO), untuk menghitung sisa waktu saat sesi dilanjutkan. */
  startedAt?: string;
  /** Jawaban peserta, per id soal. */
  answers?: Record<string, string>;
  /** Jumlah keluar-masuk layar ujian (mode anti-curang). */
  exitCount?: number;
  /** Kuota tambahan keluar-masuk dari guru/admin (+Limit). */
  extraLimit?: number;
  /** Siswa diblokir karena melebihi batas keluar-masuk. */
  blocked?: boolean;
  /** Jejak aktivitas keluar-masuk selama ujian. */
  activityLog?: { type: string; at: string }[];
  /** Penanda perangkat untuk sesi login tunggal (record internal, bukan hasil ujian). */
  deviceId?: string;
  deviceAt?: string;
}

export interface ReportWeights {
  exam: number;
  sikap: number;
  pembelajaran: number;
}

export interface ReportCard {
  id: string;
  studentId: string;
  semester: string;
  note: string;
  status: "Draft" | "Siap" | "Terkirim";
  /** Nilai sikap 0–100. */
  sikap?: number;
  /** Nilai pembelajaran 0–100. */
  pembelajaran?: number;
  /** Bobot hitung nilai rapor. */
  weights?: ReportWeights;
}

export interface ParentNotice {
  id: string;
  studentId: string;
  date: string;
  channel: "WhatsApp" | "SMS" | "Cetak";
  category: "Kehadiran" | "Nilai" | "Tagihan" | "Umum" | "Tata Tertib" | "Perpustakaan";
  message: string;
  status: "Terkirim" | "Antre";
}

export interface ConductRecord {
  id: string;
  studentId: string;
  date: string;
  kind: "Pelanggaran" | "Prestasi";
  category: string;
  points: number;
  note: string;
  recordedBy: string;
}

export interface BankQuestion {
  id: string;
  /** Paket soal tempat butir ini dikelompokkan. */
  packageId?: string;
  subject: string;
  level: "Kelas 7" | "Kelas 8" | "Kelas 9";
  type: QuestionType;
  text: string;
  options: string[];
  answer: string;
  points: number;
  difficulty: "Mudah" | "Sedang" | "Sulit";
  /** Gambar pendukung soal (data URL), opsional. */
  image?: string;
  /** Gambar pendukung tiap pilihan (data URL), opsional. */
  optionImages?: string[];
  topic: string;
  author: string;
  /** Pembahasan jawaban (opsional). */
  explanation?: string;
  /** Acak urutan pilihan (opsional). */
  shuffle?: boolean;
  /** Skor per butir 1–5 untuk format penilaian IRT. */
  irtScore?: number;
}

export interface BookLoan {
  id: string;
  bookId: string;
  studentId: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt: string | null;
  remindedAt?: string | null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  category: "Akademik" | "Ujian" | "Libur" | "Kegiatan" | "Rapat";
  description: string;
  location: string;
}

export interface PresenceSession {
  id: string;
  classId: string;
  subject: string;
  teacherId: string;
  date: string;
  start: string;
  end: string;
  token: string;
  open: boolean;
  /** E-Presensi hanya dua gerbang: datang dan pulang. */
  shift?: "Datang" | "Pulang";
}

export interface HealthMeasurement {
  id: string;
  studentId: string;
  date: string;
  /** Tinggi badan dalam sentimeter. */
  height: number;
  /** Berat badan dalam kilogram. */
  weight: number;
  note: string;
}

export interface MenstrualRecord {
  id: string;
  studentId: string;
  date: string;
  /** Lama menstruasi dalam hari. */
  duration: number;
  cycle: "Teratur" | "Tidak teratur";
  complaint: string;
  note: string;
}

export interface HealthyLunch {
  id: string;
  studentId: string;
  date: string;
  menu: string;
  carbohydrate: boolean;
  protein: boolean;
  vegetable: boolean;
  fruit: boolean;
  drink: "Air" | "Susu" | "Manis";
  note: string;
}

export interface ServiceOfficer {
  id: string;
  /** Layanan publik yang dilayani. */
  service: "uks" | "kantin" | "perpustakaan";
  name: string;
  /** Jabatan, diketik manual. */
  title: string;
  /** Urutan tampil. */
  order?: number;
  /** Foto pengurus (data URL), opsional. */
  photo?: string;
}

export interface Extracurricular {
  id: string;
  name: string;
  day: Day;
  start: string;
  end: string;
  location: string;
  coach: string;
  description: string;
}

export interface ExtracurricularMember {
  id: string;
  extracurricularId: string;
  studentId: string;
  joined: string;
  note: string;
}

export interface ServiceSettings {
  uks: {
    growth: boolean;
    menstruation: boolean;
    healthyLunch: boolean;
    visits: boolean;
    /** Ruang curhat siswa. */
    counseling: boolean;
    /** Artikel edukasi kesehatan. */
    education: boolean;
    /** Jadwal piket UKS. */
    schedule: boolean;
    intro: string;
  };
  canteen: { menu: boolean; bestSellers: boolean; nutrition: boolean; intro: string };
  library: { catalog: boolean; loans: boolean; digital: boolean; intro: string };
}

/** Pesan curhat siswa kepada guru wali atau petugas UKS. */
export interface CounselingMessage {
  id: string;
  studentId: string;
  date: string;
  topic: string;
  message: string;
  reply: string;
  repliedBy: string;
  status: "Baru" | "Dibalas";
}

/** Artikel edukasi kesehatan untuk halaman publik UKS. */
export interface HealthArticle {
  id: string;
  title: string;
  category: "Gizi" | "Kesehatan" | "Kebersihan" | "Mental";
  body: string;
  date: string;
}

/** Jadwal piket UKS. */
export interface UksDuty {
  id: string;
  day: Day;
  start: string;
  end: string;
  officer: string;
  note: string;
}

export interface PresenceEntry {
  id: string;
  sessionId: string;
  studentId: string;
  time: string;
  method: "QR" | "Manual";
  status: AttendanceStatus;
  /** Alasan izin atau sakit. Kosong untuk hadir dan alpa. */
  note?: string;
}

/** Teks dan pilihan tampilan beranda situs publik. Diatur dari menu Konten Publik. */
export interface PublicSiteContent {
  heroTitle: string;
  heroMotto: string;
  heroText: string;
  aboutTitle: string;
  aboutText: string;
  announcementTitle: string;
  footerNote: string;
  showAnnouncements: boolean;
  showStats: boolean;
  showServices: boolean;
  /** Jumlah ringkas untuk situs publik, diisi otomatis saat menyimpan. */
  studentsCount?: number;
  teachersCount?: number;
  classesCount?: number;
}

export const DEFAULT_PUBLIC_SITE: PublicSiteContent = {
  heroTitle: "SMPN 0 Blitar",
  heroMotto: "CERIA",
  heroText:
    "Cerdas, Edukatif, Religius, Indah, Aman. Sekolah yang menumbuhkan karakter dan prestasi.",
  aboutTitle: "Profil singkat",
  aboutText:
    "SMPN 0 Blitar membina siswa dengan nilai CERIA. Guru wali mendampingi setiap siswa sampai lulus. Layanan UKS, kantin sehat, dan perpustakaan mendukung kegiatan belajar sehari-hari.",
  announcementTitle: "Pengumuman",
  footerNote: "Situs publik sekolah",
  showAnnouncements: true,
  showStats: true,
  showServices: true,
};

export interface AppData {
  profile: SchoolProfile;
  /** Isi beranda situs publik yang diatur administrator. */
  publicSite: PublicSiteContent;
  students: Student[];
  teachers: Teacher[];
  classes: ClassRoom[];
  schedule: ScheduleItem[];
  grades: Grade[];
  attendance: AttendanceRecord[];
  invoices: Invoice[];
  books: Book[];
  announcements: Announcement[];
  canteen: CanteenItem[];
  canteenSales: CanteenSale[];
  medicines: Medicine[];
  healthVisits: HealthVisit[];
  users: UserAccount[];
  exams: Exam[];
  examQuestions: ExamQuestion[];
  examResults: ExamResult[];
  reportCards: ReportCard[];
  presenceSessions: PresenceSession[];
  presenceEntries: PresenceEntry[];
  parentNotices: ParentNotice[];
  conductRecords: ConductRecord[];
  /** Paket pengelompokan bank soal. */
  questionPackages: QuestionPackage[];
  bankQuestions: BankQuestion[];
  bookLoans: BookLoan[];
  calendarEvents: CalendarEvent[];
  healthMeasurements: HealthMeasurement[];
  menstrualRecords: MenstrualRecord[];
  healthyLunch: HealthyLunch[];
  serviceSettings: ServiceSettings;
  /** Struktur pengurus layanan publik. */
  serviceOfficers: ServiceOfficer[];
  /** Daftar ekstrakurikuler. */
  extracurriculars: Extracurricular[];
  /** Anggota ekstrakurikuler. */
  extracurricularMembers: ExtracurricularMember[];
  /** Jumlah JP per mapel untuk setiap kelas. Bisa diubah administrator. */
  subjectJp: Record<string, number>;
  counseling: CounselingMessage[];
  healthArticles: HealthArticle[];
  uksDuties: UksDuty[];
}

export const finalScore = (g: Grade) =>
  Math.round((g.assignment * 0.3 + g.midterm * 0.3 + g.final * 0.4) * 10) / 10;

export const gradeLetter = (n: number) =>
  n >= 90 ? "A" : n >= 80 ? "B" : n >= 70 ? "C" : n >= 60 ? "D" : "E";

export const DEFAULT_WEIGHTS: ReportWeights = { exam: 80, sikap: 10, pembelajaran: 10 };

/** Nilai rapor: gabungan nilai ujian, nilai sikap, dan nilai pembelajaran. */
export const reportScore = (
  g: Grade,
  sikap = 0,
  pembelajaran = 0,
  weights: ReportWeights = DEFAULT_WEIGHTS,
) => {
  const total = weights.exam + weights.sikap + weights.pembelajaran || 1;
  const value =
    (finalScore(g) * weights.exam + sikap * weights.sikap + pembelajaran * weights.pembelajaran) / total;
  return Math.round(value * 10) / 10;
};
