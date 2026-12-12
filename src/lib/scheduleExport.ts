import type { ClassRoom, ScheduleItem, Teacher } from "../types";
import { DAYS, slotsForDay } from "./bell";
import { scheduleCells, SUBJECT_STYLE, subjectLabel } from "./scheduleGen";

const hexToRgb = (hex: string) => {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255,
  ];
};

const shortTeacher = (name: string) => {
  const clean = name.replace(/^(Dr\.|H\.|Hj\.)\s+/i, "").replace(/,\s*.*$/, "");
  const words = clean.split(" ").filter(Boolean);
  const short = words.slice(0, 2).join(" ");
  return short.length > 20 ? `${short.slice(0, 19)}…` : short;
};

const download = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};

export function downloadSchedulePng(
  cls: ClassRoom,
  items: ScheduleItem[],
  teachers: Teacher[],
  academicYear: string,
) {
  const W = 1600;
  const H = 1180;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const teacherName = new Map(teachers.map((t) => [t.id, t.name]));
  const left = 40;
  const top = 128;
  const dayW = 130;
  const cols = 8;
  const colW = (W - left * 2 - dayW) / cols;
  const rowH = 150;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#171A2B";
  ctx.font = "700 34px 'Plus Jakarta Sans', Segoe UI, sans-serif";
  ctx.fillText(`JADWAL PELAJARAN ${cls.name}`, left, 58);
  ctx.fillStyle = "#5B60D6";
  ctx.font = "700 44px 'Plus Jakarta Sans', Segoe UI, sans-serif";
  ctx.fillText(cls.name, left, 108);
  ctx.fillStyle = "#6B7280";
  ctx.font = "500 20px 'Plus Jakarta Sans', Segoe UI, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`SMPN 0 Blitar · Semester Ganjil ${academicYear}`, W - left, 58);
  ctx.fillText("42 jam pelajaran / minggu", W - left, 88);
  ctx.textAlign = "left";

  ctx.fillStyle = "#F1F3F8";
  ctx.fillRect(left, top, W - left * 2, 58);
  ctx.fillStyle = "#333A4D";
  ctx.font = "700 20px 'Plus Jakarta Sans', Segoe UI, sans-serif";
  ctx.fillText("HARI", left + 20, top + 37);
  for (let i = 0; i < cols; i++) {
    const x = left + dayW + i * colW;
    ctx.textAlign = "center";
    ctx.fillText(`JP ${i + 1}`, x + colW / 2, top + 37);
  }
  ctx.textAlign = "left";

  DAYS.forEach((day, d) => {
    const y = top + 58 + d * rowH;
    ctx.fillStyle = "#EEF1F7";
    ctx.fillRect(left, y, dayW, rowH);
    ctx.fillStyle = "#171A2B";
    ctx.font = "700 26px 'Plus Jakarta Sans', Segoe UI, sans-serif";
    ctx.fillText(day, left + 20, y + rowH / 2 + 8);

    const cells = scheduleCells(items, cls.id, day);
    for (let i = 0; i < cols; i++) {
      const x = left + dayW + i * colW;
      const cell = cells[i];
      const style = cell?.item ? SUBJECT_STYLE[cell.item.subject] : null;
      ctx.fillStyle = style?.bg ?? "#FAFBFE";
      ctx.fillRect(x, y, colW, rowH);
      ctx.strokeStyle = "#DDE1EB";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, colW - 1, rowH - 1);

      if (cell?.item) {
        const teacher = teacherName.get(cell.item.teacherId) ?? "";
        ctx.fillStyle = style?.text ?? "#171A2B";
        ctx.textAlign = "center";
        ctx.font = "700 28px 'Plus Jakarta Sans', Segoe UI, sans-serif";
        ctx.fillText(subjectLabel(cell.item.subject), x + colW / 2, y + 58);
        ctx.font = "500 17px 'Plus Jakarta Sans', Segoe UI, sans-serif";
        ctx.fillText(shortTeacher(teacher), x + colW / 2, y + 88);
        ctx.font = "600 17px 'Plus Jakarta Sans', Segoe UI, sans-serif";
        ctx.fillText(`${cell.start} - ${cell.end}`, x + colW / 2, y + 122);
        ctx.textAlign = "left";
      }
    }
  });

  ctx.fillStyle = "#878D9E";
  ctx.font = "500 17px 'Plus Jakarta Sans', Segoe UI, sans-serif";
  ctx.fillText("UPT SP SMPN 0 Blitar", left, H - 22);
  ctx.textAlign = "right";
  ctx.fillText("Sistem Sekolah SMPN 0 Blitar", W - left, H - 22);

  canvas.toBlob((blob) => {
    if (blob) download(blob, `jadwal-${cls.name}.png`);
  }, "image/png");
}

const esc = (value: string) =>
  value
    .replace(/[^\x20-\x7E]/g, "-")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

const buildPage = (
  cls: ClassRoom,
  items: ScheduleItem[],
  teachers: Teacher[],
  academicYear: string,
) => {
  const ops: string[] = [];
  const rgb = (hex: string) => hexToRgb(hex).map((v) => v.toFixed(3)).join(" ");
  const rect = (x: number, y: number, w: number, h: number, hex: string) =>
    ops.push(`${rgb(hex)} rg ${x} ${y} ${w} ${h} re f`);
  const border = (x: number, y: number, w: number, h: number) =>
    ops.push(`0.85 0.87 0.92 RG 0.6 w ${x} ${y} ${w} ${h} re S`);
  const text = (
    x: number,
    y: number,
    size: number,
    value: string,
    hex = "#171A2B",
    bold = false,
  ) => ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${rgb(hex)} rg 1 0 0 1 ${x} ${y} Tm (${esc(value)}) Tj ET`);
  const center = (x: number, w: number, y: number, size: number, value: string, hex: string, bold = false) =>
    text(x + Math.max(2, (w - value.length * size * 0.5) / 2), y, size, value, hex, bold);

  const teacherName = new Map(teachers.map((t) => [t.id, t.name]));

  rect(0, 0, 842, 595, "#FFFFFF");
  text(24, 566, 16, "JADWAL PELAJARAN " + cls.name, "#171A2B", true);
  text(24, 550, 8, `SMPN 0 Blitar - Semester Ganjil ${academicYear} - 42 jam pelajaran per minggu`, "#6B7280");
  text(818 - 150, 566, 8, `Kelas ${cls.name}`, "#5B60D6", true);

  const left = 24;
  const tableTop = 532;
  const dayW = 54;
  const colW = (842 - left * 2 - dayW) / 8;
  const headH = 20;
  const rowH = 66;

  rect(left, tableTop - headH, 842 - left * 2, headH, "#EEF1F7");
  text(left + 6, tableTop - 14, 7, "HARI", "#333A4D", true);
  for (let i = 0; i < 8; i++) {
    const x = left + dayW + i * colW;
    center(x, colW, tableTop - 14, 7, `JP ${i + 1}`, "#333A4D", true);
  }

  DAYS.forEach((day, d) => {
    const rowTop = tableTop - headH - (d + 1) * rowH;
    const rowY = rowTop;
    rect(left, rowY, dayW, rowH, "#EEF1F7");
    center(left, dayW, rowY + rowH / 2 - 3, 9, day, "#171A2B", true);

    const cells = scheduleCells(items, cls.id, day);
    for (let i = 0; i < 8; i++) {
      const x = left + dayW + i * colW;
      const cell = cells[i];
      const style = cell?.item ? SUBJECT_STYLE[cell.item.subject] : null;
      rect(x, rowY, colW, rowH, style?.bg ?? "#FAFBFE");
      border(x, rowY, colW, rowH);
      if (cell?.item) {
        const teacher = teacherName.get(cell.item.teacherId) ?? "";
        center(x, colW, rowY + rowH - 24, 9, subjectLabel(cell.item.subject), style?.text ?? "#171A2B", true);
        center(x, colW, rowY + rowH - 36, 6, shortTeacher(teacher), style?.text ?? "#333A4D");
        center(x, colW, rowY + rowH - 47, 6, `${cell.start}-${cell.end}`, style?.text ?? "#333A4D");
      }
    }
  });

  text(24, 30, 7, "UPT SP SMPN 0 Blitar", "#878D9E");
  text(818 - 120, 30, 7, "Sistem Sekolah SMPN 0 Blitar", "#878D9E");

  return ops.join("\n");
};

export function downloadSchedulePdf(
  classes: ClassRoom[],
  items: ScheduleItem[],
  teachers: Teacher[],
  academicYear: string,
) {
  const objects: string[] = [];
  const pageIds = classes.map((_, i) => 5 + i * 2);
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${classes.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";

  classes.forEach((cls, i) => {
    const pageId = 5 + i * 2;
    const contentId = pageId + 1;
    const stream = buildPage(cls, items, teachers, academicYear);
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = pdf.length;
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

  download(new Blob([new TextEncoder().encode(pdf)], { type: "application/pdf" }), "jadwal-semua-kelas.pdf");
}

export { download };
