import * as XLSX from "xlsx";
import type { AppData, Student, Gender, HealthMeasurement } from "../types";
import { uid } from "../store";

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();

const findHeaderRow = (rows: any[][]): number => {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const cells = (rows[i] ?? []).map((c) => norm(c));
    if (cells.some((c) => c.includes("nama") && (c.includes("siswa") || c.includes("lengkap")))) return i;
    if (cells.some((c) => c === "nama lengkap siswa")) return i;
  }
  // fallback: row containing "nama"
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    if ((rows[i] ?? []).some((c) => norm(c).includes("nama"))) return i;
  }
  return -1;
};

const colIndex = (headers: string[], ...names: string[]) => {
  for (const n of names) {
    const i = headers.findIndex((h) => h.includes(n));
    if (i >= 0) return i;
  }
  return -1;
};

const excelDateToISO = (v: unknown): string => {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "number") {
    // Excel serial
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    return d.toISOString().slice(0, 10);
  }
  const s = String(v ?? "").trim();
  if (!s) return "";
  // try parse
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return s;
};

const toGender = (v: unknown): Gender | null => {
  const t = norm(v);
  if (t.startsWith("l")) return "L";
  if (t.startsWith("p")) return "P";
  return null;
};

export interface ImportResult {
  created: number;
  updated: number;
  skipped: number;
}

export const importStudentWorkbook = async (
  file: File,
  data: AppData,
  replace: (key: any, items: any) => void,
  notify: (m: string, t?: any) => void,
): Promise<ImportResult> => {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array", cellDates: true });
  const classByName = new Map(data.classes.map((c) => [c.name.trim().toUpperCase(), c]));
  const students = [...data.students];
  const measurements = [...data.healthMeasurements];
  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "" }) as any[][];
    const hi = findHeaderRow(rows);
    if (hi < 0) { skipped++; continue; }
    const headers = (rows[hi] ?? []).map((c) => norm(c));
    const idxName = colIndex(headers, "nama lengkap", "nama siswa", "nama");
    if (idxName < 0) { skipped++; continue; }
    const idxGender = colIndex(headers, "gender", "jenis kelamin", "l/p");
    const idxBirth = colIndex(headers, "tanggal lahir", "tgl lahir", "lahir");
    const idxNis = colIndex(headers, "nis");
    const idxNisn = colIndex(headers, "nisn");
    const idxHeight = colIndex(headers, "tinggi");
    const idxWeight = colIndex(headers, "berat");
    const idxParent = colIndex(headers, "nama wali", "wali murid", "orang tua");
    const idxPhone = colIndex(headers, "nomor telepon", "telepon", "hp", "no hp");
    const idxAddr = colIndex(headers, "alamat");

    const cls = classByName.get(sheetName.trim().toUpperCase());
    if (!cls) { skipped++; continue; }

    for (let r = hi + 1; r < rows.length; r++) {
      const row = rows[r] ?? [];
      const name = String(row[idxName] ?? "").trim();
      if (!name) continue;
      if (norm(name).startsWith("rata")) continue;
      if (norm(name).startsWith("wali kelas")) continue;

      // find existing student
      const nis = idxNis >= 0 ? String(row[idxNis] ?? "").trim() : "";
      const nisn = idxNisn >= 0 ? String(row[idxNisn] ?? "").trim() : "";
      let existingIdx = -1;
      if (nis) existingIdx = students.findIndex((s) => s.nis === nis && s.classId === cls.id);
      if (existingIdx < 0 && nisn) existingIdx = students.findIndex((s) => s.nisn === nisn);
      if (existingIdx < 0) existingIdx = students.findIndex((s) => s.name.toLowerCase() === name.toLowerCase() && s.classId === cls.id);

      const g = idxGender >= 0 ? toGender(row[idxGender]) : null;
      const birth = idxBirth >= 0 ? excelDateToISO(row[idxBirth]) : "";
      const parent = idxParent >= 0 ? String(row[idxParent] ?? "").trim() : "";
      const phone = idxPhone >= 0 ? String(row[idxPhone] ?? "").trim() : "";
      const addr = idxAddr >= 0 ? String(row[idxAddr] ?? "").trim() : "";
      const height = idxHeight >= 0 ? Number(row[idxHeight]) : NaN;
      const weight = idxWeight >= 0 ? Number(row[idxWeight]) : NaN;

      if (existingIdx >= 0) {
        const s = { ...students[existingIdx] };
        if (name) s.name = name;
        if (g) s.gender = g;
        if (birth) s.birthDate = birth;
        if (nis) s.nis = nis;
        if (nisn) s.nisn = nisn;
        if (parent) s.parentName = parent;
        if (phone) s.phone = phone;
        if (addr) s.address = addr;
        s.classId = cls.id;
        students[existingIdx] = s;
        updated++;
      } else {
        const newS: Student = {
          id: uid("s"),
          nis: nis || uid("nis").slice(0, 8),
          nisn: nisn || undefined,
          name,
          gender: g ?? "L",
          classId: cls.id,
          birthDate: birth || new Date().toISOString().slice(0, 10),
          phone: phone || "",
          address: addr || "",
          parentName: parent || "",
          status: "Aktif",
          joined: new Date().toISOString().slice(0, 10),
        };
        students.unshift(newS);
        created++;
        // health measurement
        if (!isNaN(height) && !isNaN(weight) && height > 0 && weight > 0) {
          measurements.unshift({
            id: uid("hm"),
            studentId: newS.id,
            date: new Date().toISOString().slice(0, 10),
            height,
            weight,
            note: "Impor dari template",
          });
        }
        // also update existing student measurement
      }
      // health measurement for existing
      if (existingIdx >= 0 && !isNaN(height) && !isNaN(weight) && height > 0 && weight > 0) {
        const sid = students[existingIdx].id;
        measurements.unshift({
          id: uid("hm"),
          studentId: sid,
          date: new Date().toISOString().slice(0, 10),
          height,
          weight,
          note: "Impor dari template",
        });
      }
    }
  }

  replace("students", students);
  replace("healthMeasurements", measurements);
  const msg = `Impor selesai: ${created} siswa baru, ${updated} diperbarui.`;
  notify(msg);
  return { created, updated, skipped };
};
