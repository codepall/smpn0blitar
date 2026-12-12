/**
 * ZIP dan DOCX sederhana tanpa library.
 * Dipakai untuk membuat template soal Word dan membaca kembali file yang diisi guru.
 */

const encoder = new TextEncoder();

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (data: Uint8Array) => {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const writeU16 = (view: DataView, offset: number, value: number) => view.setUint16(offset, value, true);
const writeU32 = (view: DataView, offset: number, value: number) => view.setUint32(offset, value, true);

/** ZIP tanpa kompresi (method 0). Cukup untuk file DOCX kecil. */
const zipStore = (files: { name: string; data: Uint8Array }[]) => {
  const entries = files.map((f) => ({ ...f, nameBytes: encoder.encode(f.name), crc: crc32(f.data) }));
  let size = 22;
  entries.forEach((e) => (size += 30 + e.nameBytes.length + e.data.length + 46 + e.nameBytes.length));

  const buffer = new ArrayBuffer(size);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let offset = 0;
  const records: { entry: (typeof entries)[number]; localOffset: number }[] = [];

  // 2026-12-12, agar Word menampilkan tanggal file yang wajar.
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 12;

  // Semua entri lokal ditulis dulu, central directory menyusul di akhir.
  entries.forEach((e) => {
    const localOffset = offset;
    writeU32(view, offset, 0x04034b50);
    writeU16(view, offset + 4, 20);
    writeU16(view, offset + 6, 0x0800);
    writeU16(view, offset + 8, 0);
    writeU16(view, offset + 10, dosTime);
    writeU16(view, offset + 12, dosDate);
    writeU32(view, offset + 14, e.crc);
    writeU32(view, offset + 18, e.data.length);
    writeU32(view, offset + 22, e.data.length);
    writeU16(view, offset + 26, e.nameBytes.length);
    writeU16(view, offset + 28, 0);
    offset += 30;
    bytes.set(e.nameBytes, offset);
    offset += e.nameBytes.length;
    bytes.set(e.data, offset);
    offset += e.data.length;
    records.push({ entry: e, localOffset });
  });

  const centralStart = offset;
  records.forEach(({ entry: e, localOffset }) => {
    writeU32(view, offset, 0x02014b50);
    writeU16(view, offset + 4, 20);
    writeU16(view, offset + 6, 20);
    writeU16(view, offset + 8, 0x0800);
    writeU16(view, offset + 10, 0);
    writeU16(view, offset + 12, dosTime);
    writeU16(view, offset + 14, dosDate);
    writeU32(view, offset + 16, e.crc);
    writeU32(view, offset + 20, e.data.length);
    writeU32(view, offset + 24, e.data.length);
    writeU16(view, offset + 28, e.nameBytes.length);
    writeU16(view, offset + 30, 0);
    writeU16(view, offset + 32, 0);
    writeU16(view, offset + 34, 0);
    writeU16(view, offset + 36, 0);
    writeU32(view, offset + 38, 0);
    writeU32(view, offset + 42, localOffset);
    offset += 46;
    bytes.set(e.nameBytes, offset);
    offset += e.nameBytes.length;
  });

  const centralSize = offset - centralStart;
  writeU32(view, offset, 0x06054b50);
  writeU16(view, offset + 4, 0);
  writeU16(view, offset + 6, 0);
  writeU16(view, offset + 8, entries.length);
  writeU16(view, offset + 10, entries.length);
  writeU32(view, offset + 12, centralSize);
  writeU32(view, offset + 16, centralStart);
  writeU16(view, offset + 20, 0);
  return new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
};

const escapeXml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const docParagraph = (text: string, bold = false) =>
  `<w:p><w:r>${bold ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;

/** Buat file DOCX dari daftar baris teks. */
export const makeDocx = (lines: { text: string; bold?: boolean }[]) => {
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
${lines.map((l) => docParagraph(l.text, l.bold)).join("\n")}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr>
</w:body></w:document>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  return zipStore([
    { name: "[Content_Types].xml", data: encoder.encode(contentTypes) },
    { name: "_rels/.rels", data: encoder.encode(rels) },
    { name: "word/document.xml", data: encoder.encode(document) },
  ]);
};

export const downloadDocx = (blob: Blob, filename: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

const inflateRaw = async (data: Uint8Array) => {
  if (typeof DecompressionStream === "undefined") throw new Error("Browser ini belum mendukung pembacaan file Word.");
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

/** Ambil teks paragraf dari file DOCX. */
export const readDocxParagraphs = async (file: File): Promise<string[]> => {
  const buffer = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(buffer.buffer);
  let eocd = -1;
  for (let i = buffer.length - 22; i >= 0 && i >= buffer.length - 66000; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("File bukan DOCX yang valid.");

  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  let target: { method: number; size: number; local: number } | null = null;
  const decoder = new TextDecoder();

  for (let i = 0; i < count; i++) {
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const size = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const local = view.getUint32(offset + 42, true);
    const name = decoder.decode(buffer.subarray(offset + 46, offset + 46 + nameLength));
    if (name === "word/document.xml") target = { method, size, local };
    offset += 46 + nameLength + extraLength + commentLength;
  }
  if (!target) throw new Error("File Word tidak berisi dokumen.");

  const localNameLength = view.getUint16(target.local + 26, true);
  const localExtraLength = view.getUint16(target.local + 28, true);
  const start = target.local + 30 + localNameLength + localExtraLength;
  const raw = buffer.subarray(start, start + target.size);
  const xml = decoder.decode(target.method === 0 ? raw : await inflateRaw(raw));

  return Array.from(xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)).map((match) => {
    const text = Array.from(match[0].matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g))
      .map((m) => m[1])
      .join("");
    return text
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, "&")
      .trim();
  });
};
