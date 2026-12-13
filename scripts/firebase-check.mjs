/**
 * Cek data Firestore `schools/main` dari terminal.
 *
 * Jalankan: node scripts/firebase-check.mjs
 *
 * Butuh environment variable (isi lewat Settings → Project settings → Secrets):
 *   VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID,
 *   VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID, VITE_FIREBASE_APP_ID
 * Opsional, bila aturan Firestore hanya mengizinkan pengguna masuk:
 *   FIREBASE_TEST_EMAIL, FIREBASE_TEST_PASSWORD
 */
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore, doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";

const config = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const missing = Object.entries(config).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) {
  console.log("Environment belum lengkap. Kosong:", missing.join(", "));
  process.exit(2);
}

const app = initializeApp(config);
const db = getFirestore(app);

if (process.env.FIREBASE_TEST_EMAIL && process.env.FIREBASE_TEST_PASSWORD) {
  try {
    await signInWithEmailAndPassword(getAuth(app), process.env.FIREBASE_TEST_EMAIL, process.env.FIREBASE_TEST_PASSWORD);
    console.log("Masuk sebagai", process.env.FIREBASE_TEST_EMAIL);
  } catch (err) {
    console.log("Gagal masuk:", err.code || err.message);
  }
}

const ref = doc(db, "schools", "main");

try {
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    console.log("Dokumen schools/main tidak ada.");
    process.exit(1);
  }
  const data = snap.data();
  console.log("Baca berhasil.");
  console.log("Ujian:", (data.exams ?? []).length, "| Soal bank:", (data.bankQuestions ?? []).length, "| Paket:", (data.questionPackages ?? []).length);
  for (const e of data.exams ?? []) {
    console.log(
      `- ${e.title} | tanggal=${e.date} mulai=${e.start} batas=${e.end} status=${e.status} paket=${e.packageId || "-"}`,
    );
  }
  for (const e of data.exams ?? []) {
    const eq = (data.examQuestions ?? []).filter((q) => q.examId === e.id);
    const withUndefined = eq.filter((q) => Object.values(q).some((v) => v === undefined)).length;
    console.log(`  soal ujian ${e.id}: ${eq.length} butir | token=${e.token} | questions=${e.questions} | field kosong=${withUndefined}`);
  }
  for (const p of data.questionPackages ?? []) {
    const count = (data.bankQuestions ?? []).filter((q) => q.packageId === p.id).length;
    console.log(`  paket ${p.id} "${p.name}" ${p.level} → ${count} soal`);
  }

  // Uji izin tulis tanpa mengubah data penting.
  try {
    await updateDoc(ref, { _checkAt: serverTimestamp() });
    console.log("Tulis berhasil. Aturan Firestore mengizinkan simpan.");
  } catch (err) {
    console.log("Tulis GAGAL:", err.code || err.message);
    console.log("Ini sebab data kembali ke nilai lama.");
  }
} catch (err) {
  console.log("Baca GAGAL:", err.code || err.message);
  process.exit(1);
}

process.exit(0);
