/**
 * Tulis daftar ke Firestore tanpa menghapus butir yang dibuat perangkat lain.
 *
 * Masalah lama: aplikasi menulis seluruh daftar dari salinan di browser.
 * Bila salinan itu kosong atau sudah usang, data di server ikut terhapus.
 * Sekarang daftar lokal digabung dengan daftar terbaru di server:
 * - butir lokal dipakai (editan lokal menang),
 * - butir server yang belum dilihat perangkat ini tetap disimpan,
 * - butir yang dihapus lewat `removed` tidak dikembalikan.
 */

const idOf = (value: unknown): string => {
  if (!value || typeof value !== "object") return "";
  const id = (value as { id?: unknown }).id;
  return id == null ? "" : String(id);
};

export function mergeList(local: unknown, server: unknown, removed?: Set<string>): unknown {
  if (!Array.isArray(local) || !Array.isArray(server)) return local;
  const out = [...local];
  const seen = new Set(local.map(idOf).filter(Boolean));
  for (const item of server) {
    const id = idOf(item);
    if (id && (seen.has(id) || removed?.has(id))) continue;
    out.push(item);
  }
  return out;
}

/** Nilai daftar digabung; nilai lain (objek) memakai nilai lokal. */
export function mergeValue(local: unknown, server: unknown, removed?: Set<string>): unknown {
  return mergeList(local, server, removed);
}
