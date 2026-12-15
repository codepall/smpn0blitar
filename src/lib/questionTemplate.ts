import * as XLSX from "xlsx";
import type { BankQuestion, QuestionType, ScoringFormat } from "../types";

const typeMap: Record<string, QuestionType> = {
  "pilihan ganda": "Pilihan Ganda",
  pg: "Pilihan Ganda",
  "pg kompleks": "PG Kompleks",
  "pg multi": "PG Kompleks",
  kompleks: "PG Kompleks",
  "benar/salah": "Benar/Salah",
  "benar salah": "Benar/Salah",
  bs: "Benar/Salah",
  isian: "Isian Singkat",
  "isian singkat": "Isian Singkat",
  uraian: "Uraian",
  essay: "Uraian",
};

const levelOf = (raw: string): BankQuestion["level"] => {
  const text = raw.toLowerCase();
  if (text.includes("9")) return "Kelas 9";
  if (text.includes("8")) return "Kelas 8";
  return "Kelas 7";
};

const HEADERS = [
  "no_soal",
  "tipe_soal",
  "kelas",
  "pertanyaan",
  "gambar_soal",
  "opsi_a",
  "opsi_b",
  "opsi_c",
  "opsi_d",
  "opsi_e",
  "gambar_opsi_a",
  "gambar_opsi_b",
  "gambar_opsi_c",
  "gambar_opsi_d",
  "gambar_opsi_e",
  "kunci_jawaban",
  "bobot_skor",
  "skor_irt",
];

const EXAMPLES = [
  [
    1, "Pilihan Ganda", "Kelas 7",
    "Akar-akar dari persamaan kuadrat x² - 5x + 6 = 0 adalah ...", "",
    "x = 2 atau x = 3", "x = -2 atau x = -3", "x = 1 atau x = 6", "x = -1 atau x = 6", "x = 2 atau x = -3",
    "", "", "", "", "",
    "A", 2, 3,
  ],
  [
    2, "Uraian", "Kelas 8",
    "Harga 2 buku tulis dan 3 pensil adalah Rp17.000. Tentukan harga 1 buku tulis dan 1 pensil.", "",
    "", "", "", "", "",
    "", "", "", "", "",
    "", 10, "",
  ],
];

const normalizeHeader = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const downloadQuestionTemplate = () => {
  const ws = XLSX.utils.aoa_to_sheet([HEADERS, ...EXAMPLES]);
  ws["!cols"] = HEADERS.map((h) => ({ wch: Math.max(12, h.length + 4) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Template_Soal");
  XLSX.writeFile(wb, "template-bank-soal.xlsx");
};

export interface QuestionImportResult {
  questions: BankQuestion[];
  total: number;
  failed: number;
  errors: string[];
}

export const parseQuestionExcel = async (
  file: File,
  fallbackAuthor: string,
  scoringFormat: ScoringFormat = "Standar",
): Promise<QuestionImportResult> => {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return { questions: [], total: 0, failed: 0, errors: [] };
  const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "" }) as any[][];
  if (rows.length === 0) return { questions: [], total: 0, failed: 0, errors: [] };

  const first = (rows[0] ?? []).map((c) => normalizeHeader(String(c ?? "")));
  const hasHeader = first.includes("pertanyaan") || first.includes("question");
  const headers = hasHeader ? first : HEADERS.map(normalizeHeader);
  const body = hasHeader ? rows.slice(1) : rows;
  const column = (name: string) => headers.indexOf(normalizeHeader(name));

  const idx = {
    tipe: column("tipe soal"),
    kelas: column("kelas"),
    pertanyaan: column("pertanyaan"),
    kunci: column("kunci jawaban"),
    poin: column("bobot skor"),
    irt: column("skor irt"),
    a: column("opsi a"),
    b: column("opsi b"),
    c: column("opsi c"),
    d: column("opsi d"),
    e: column("opsi e"),
  };

  const pick = (row: any[], index: number) => (index >= 0 ? String(row[index] ?? "").trim() : "");

  const questions: BankQuestion[] = [];
  const errors: string[] = [];
  let failed = 0;
  let total = 0;

  body.forEach((row, rowIndex) => {
    const rowNo = rowIndex + 2;
    const rawRow = row.map((c) => String(c ?? "").trim());
    if (rawRow.every((c) => !c)) return;
    total += 1;
    const fail = (message: string) => {
      failed += 1;
      errors.push(`Baris ${rowNo}: ${message}`);
    };

    const textQuestion = pick(row, idx.pertanyaan);
    if (!textQuestion) return fail("pertanyaan kosong");

    const rawType = pick(row, idx.tipe).toLowerCase();
    const type = typeMap[rawType];
    if (!type) return fail(`tipe soal tidak dikenali (${pick(row, idx.tipe) || "kosong"})`);

    const rawOptions = [idx.a, idx.b, idx.c, idx.d, idx.e].map((index) => pick(row, index));
    const filledOptions = rawOptions.filter((o) => o.length > 0);
    const keyRaw = pick(row, idx.kunci).toUpperCase();
    const poinRaw = pick(row, idx.poin);
    const irtRaw = pick(row, idx.irt);

    if (scoringFormat === "IRT" && type === "Uraian") {
      return fail("soal Essay tidak tersedia pada format IRT");
    }

    if (type === "Pilihan Ganda" || type === "PG Kompleks") {
      if (filledOptions.length < 2) return fail("soal PG/PG Multi harus punya minimal 2 opsi");
      if (!keyRaw) return fail("kunci jawaban kosong");
      const keyLetters = keyRaw.split("|").map((s) => s.trim()).filter(Boolean);
      if (type === "Pilihan Ganda" && (keyLetters.length !== 1 || !/^[A-E]$/.test(keyLetters[0]))) {
        return fail("kunci PG harus satu huruf A–E");
      }
      if (type === "PG Kompleks" && (keyLetters.length < 1 || keyLetters.some((k) => !/^[A-E]$/.test(k)))) {
        return fail("kunci PG Multi harus huruf A–E dipisah |");
      }
      if (keyLetters.some((letter) => !rawOptions[letter.charCodeAt(0) - 65])) {
        return fail("kunci menunjuk opsi yang kosong");
      }
      // Opsi yang kosong di tengah tidak boleh membuat huruf kunci bergeser.
      if (rawOptions.some((o, i) => !o && rawOptions.slice(i + 1).some((x) => x))) {
        return fail("opsi kosong di tengah pilihan");
      }
    } else {
      // Essay/Uraian tidak boleh membawa opsi atau kunci jawaban dari template PG.
      if (filledOptions.length > 0) return fail("soal Essay tidak boleh mengisi kolom opsi");
      if (keyRaw) return fail("soal Essay tidak boleh mengisi kolom kunci");
      if (type === "Uraian") {
        const weight = Number(poinRaw);
        if (!poinRaw || !Number.isFinite(weight) || weight <= 0) {
          return fail("bobot Essay harus angka lebih dari 0");
        }
      }
    }

    let points = Number(poinRaw);
    if (!Number.isFinite(points) || points <= 0) {
      if (type === "Uraian") return fail("bobot Essay tidak valid");
      points = 10;
    }

    let irtScore: number | undefined;
    if (scoringFormat === "IRT") {
      if (irtRaw) {
        const n = Number(irtRaw);
        if (!Number.isInteger(n) || n < 1 || n > 5) {
          return fail("skor IRT harus bilangan bulat 1–5");
        }
        irtScore = n;
      } else {
        irtScore = 1;
      }
    }

    const question: BankQuestion = {
      id: "",
      subject: "Umum",
      level: levelOf(pick(row, idx.kelas) || "Kelas 7"),
      type,
      text: textQuestion,
      options: type === "Pilihan Ganda" || type === "PG Kompleks" ? rawOptions.filter((o) => o.length > 0) : [],
      answer: type === "Uraian" ? "" : keyRaw,
      points,
      difficulty: "Sedang",
      topic: "Umum",
      author: fallbackAuthor,
      ...(irtScore != null ? { irtScore } : {}),
    };
    questions.push(question);
  });

  return { questions, total, failed, errors };
};
