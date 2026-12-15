import { doc, getDocFromServer, onSnapshot, updateDoc } from "firebase/firestore";
import { portalDb as db } from "../eujian/firebasePortal";
import { seed } from "../data/seed";
import { migrate } from "../store";
import { mergeValue } from "./mergeWrite";
import type { AppData } from "../types";

const REF = doc(db, "schools", "main");
const PUBLIC_REF = doc(db, "schools", "public");

/**
 * Data terakhir yang benar-benar terbaca dari Firestore.
 * Selama nilainya null, data sekolah belum diketahui, jadi tidak boleh ditulis.
 */
let lastSnapshot: AppData | null = null;

/** Baca data situs publik tanpa login. Data pribadi siswa tidak ada di dokumen ini. */
export function subscribePublicData(cb: (data: AppData) => void): () => void {
  return onSnapshot(
    PUBLIC_REF,
    (snap) => {
      if (!snap.exists()) {
        cb(seed);
        return;
      }
      cb({ ...seed, ...(snap.data() as Partial<AppData>) });
    },
    (err) => {
      console.error("Gagal membaca data publik:", err?.code || err?.message || err);
      cb(seed);
    },
  );
}

export function subscribeAppData(cb: (data: AppData) => void): () => void {
  return onSnapshot(
    REF,
    (snap) => {
      if (snap.exists()) {
        const data = migrate(snap.data());
        // Bacaan dari cache tidak boleh menjadi dasar penyimpanan.
        lastSnapshot = snap.metadata.fromCache ? null : data;
        cb(data);
      } else {
        // Jangan pernah membuat dokumen dari data contoh: itu menghapus data asli.
        lastSnapshot = null;
        cb(seed);
      }
    },
    (err) => {
      // Jangan simpan data contoh saat server gagal dibaca: itu bisa menimpa data asli.
      console.error("Gagal membaca data sekolah dari Firestore:", err?.code || err?.message || err);
      lastSnapshot = null;
      cb(seed);
    },
  );
}

/**
 * Simpan hanya bagian yang berubah.
 *
 * Sebelum menulis, dokumen server dibaca ulang lalu daftar digabung, supaya
 * salinan browser yang usang tidak menghapus data yang ada di server.
 */
export function saveAppData(data: AppData): void {
  if (!lastSnapshot) {
    console.error("Perubahan tidak disimpan: data sekolah belum berhasil dibaca dari server.");
    return;
  }
  const base = lastSnapshot;
  const keys = (Object.keys(data) as (keyof AppData)[]).filter(
    (key) => JSON.stringify(data[key]) !== JSON.stringify(base[key]),
  );
  lastSnapshot = data;
  if (keys.length === 0) return;

  void (async () => {
    try {
      const snap = await getDocFromServer(REF);
      if (!snap.exists()) {
        console.error("Perubahan tidak disimpan: dokumen data sekolah tidak ada.");
        return;
      }
      const server = snap.data() as Record<string, unknown>;
      const patch: Record<string, unknown> = {};
      for (const key of keys) {
        const before = Array.isArray(base[key]) ? (base[key] as { id?: string }[]) : [];
        const now = Array.isArray(data[key]) ? (data[key] as { id?: string }[]) : [];
        const kept = new Set(now.map((item) => String(item?.id)));
        const removed = new Set(before.map((item) => String(item?.id)).filter((id) => id && !kept.has(id)));
        patch[key] = mergeValue(data[key], server[key], removed);
      }
      await updateDoc(REF, patch);
    } catch (err: any) {
      console.error("Gagal menyimpan data sekolah ke Firestore:", err?.code || err?.message || err);
    }
  })();
}
