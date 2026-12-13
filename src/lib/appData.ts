import { doc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { seed } from "../data/seed";
import { migrate } from "../store";
import type { AppData } from "../types";

const REF = doc(db, "schools", "main");
const PUBLIC_REF = doc(db, "schools", "public");

/** Data terakhir yang diterima dari Firestore, dipakai untuk menulis seperlunya. */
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
        lastSnapshot = data;
        cb(data);
      } else {
        setDoc(REF, seed).catch(() => {
          /* ignore */ 
        });
        lastSnapshot = seed;
        cb(seed);
      }
    },
    (err) => {
      // Tampilkan sebabnya supaya data contoh tidak disangka data sekolah.
      console.error("Gagal membaca data sekolah dari Firestore:", err?.code || err?.message || err);
      lastSnapshot = seed;
      cb(seed);
    },
  );
}

/**
 * Simpan hanya bagian yang berubah, supaya data lama yang masih dipegang
 * portal tidak menimpa jadwal ujian yang baru diubah dari halaman admin.
 */
export function saveAppData(data: AppData): void {
  if (!lastSnapshot) {
    // Belum ada data dasar dari server; jangan timpa dokumen dengan data lokal.
    lastSnapshot = data;
    return;
  }
  const changes: Record<string, unknown> = {};
  for (const key of Object.keys(data) as (keyof AppData)[]) {
    if (JSON.stringify(data[key]) !== JSON.stringify(lastSnapshot[key])) changes[key] = data[key];
  }
  lastSnapshot = data;
  if (Object.keys(changes).length === 0) return;
  updateDoc(REF, changes).catch((err) => {
    console.error("Gagal menyimpan data sekolah ke Firestore:", err?.code || err?.message || err);
  });
}
