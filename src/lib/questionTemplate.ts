import * as XLSX from "xlsx";
import type { BankQuestion, QuestionType } from "../types";

const typeMap: Record<string, QuestionType> = {
  "pilihan ganda": "Pilihan Ganda",
  pg: "Pilihan Ganda",
  "pg kompleks": "PG Kompleks",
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

const difficultyOf = (raw: string): BankQuestion["difficulty"] => {
  const text = raw.toLowerCase();
  if (text.includes("sulit")) return "Sulit";
  if (text.includes("mudah")) return "Mudah";
  return "Sedang";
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
];

const EXAMPLES = [
  [
    1, "Pilihan Ganda", "Kelas 7",
    "Akar-akar dari persamaan kuadrat x² - 5x + 6 = 0 adalah ...", "",
    "x = 2 atau x = 3", "x = -2 atau x = -3", "x = 1 atau x = 6", "x = -1 atau x = 6", "x = 2 atau x = -3",
    "", "", "", "", "",
    "A", 2,
  ],
  [
    2, "Uraian", "Kelas 8",
    "Harga 2 buku tulis dan 3 pensil adalah Rp17.000. Tentukan harga 1 buku tulis dan 1 pensil.", "",
    "", "", "", "", "",
    "", "", "", "", "",
    "Rubrik: model 2x+3y=17000 [3], eliminasi x=5500 y=2000 [4], total [3].", 10,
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
  XLSX.writeFile(wb, "template-bank-soal-smpn2-blitar.xlsx");
};

export const parseQuestionExcel = async (file: File, fallbackAuthor: string): Promise<BankQuestion[]> => {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return [];
  const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "" }) as any[][];
  if (rows.length === 0) return [];

  const first = (rows[0] ?? []).map((c) => normalizeHeader(String(c ?? "")));
  const hasHeader = first.includes("pertanyaan") || first.includes("question");
  const headers = hasHeader ? first : HEADERS.map(normalizeHeader);
  const body = hasHeader ? rows.slice(1) : rows;
  const column = (name: string) => headers.indexOf(normalizeHeader(name));

  const idx = {
    tipe: column("tipe soal"),
    kelas: column("kelas"),
    pertanyaan: column("pertanyaan"),
    gambarSoal: column("gambar soal"),
    kunci: column("kunci jawaban"),
    poin: column("bobot skor"),
    a: column("opsi a"),
    b: column("opsi b"),
    c: column("opsi c"),
    d: column("opsi d"),
    e: column("opsi e"),
    ga: column("gambar opsi a"),
    gb: column("gambar opsi b"),
    gc: column("gambar opsi c"),
    gd: column("gambar opsi d"),
    ge: column("gambar opsi e"),
  };

  const pick = (row: any[], index: number) => (index >= 0 ? String(row[index] ?? "").trim() : "");

  return body
    .map((row) => {
      const textQuestion = pick(row, idx.pertanyaan);
      if (!textQuestion) return null;
      const type = typeMap[pick(row, idx.tipe).toLowerCase()] ?? "Pilihan Ganda";
      const options = [idx.a, idx.b, idx.c, idx.d, idx.e].map((index) => pick(row, index));
      const points = Number(pick(row, idx.poin));
      const levelRaw = pick(row, idx.kelas);
      const question: BankQuestion = {
        id: "",
        subject: "Umum",
        level: levelOf(levelRaw || "Kelas 7"),
        type,
        text: textQuestion,
        options:
          type === "Pilihan Ganda" || type === "PG Kompleks"
            ? options.filter((option) => option.length > 0)
            : [],
        answer: pick(row, idx.kunci),
        points: points > 0 ? points : 10,
        difficulty: "Sedang",
        topic: "Umum",
        author: fallbackAuthor,
      };
      return question;
    })
    .filter((q): q is BankQuestion => Boolean(q));
};