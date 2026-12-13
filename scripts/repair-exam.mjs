/**
 * Uji simpan ujian + paket, lalu pasang paket ke ujian yang ada.
 * Jalankan: node scripts/repair-exam.mjs
 */
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { initializeFirestore, doc, getDoc, updateDoc } from "firebase/firestore";

const config = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(config);
// Sama seperti aplikasi: field kosong diabaikan.
const db = initializeFirestore(app, { ignoreUndefinedProperties: true });
await signInWithEmailAndPassword(getAuth(app), process.env.FIREBASE_TEST_EMAIL, process.env.FIREBASE_TEST_PASSWORD);

const REF = doc(db, "schools", "main");
const snap = await getDoc(REF);
const data = snap.data();
const exam = (data.exams ?? [])[0];
if (!exam) {
  console.log("Tidak ada ujian.");
  process.exit(1);
}
const pkg = (data.questionPackages ?? []).find((p) => p.name === "Perubahan Sosial") ?? (data.questionPackages ?? [])[0];
const bank = (data.bankQuestions ?? []).filter((q) => q.packageId === pkg.id);
console.log("SEBELUM:", `mulai=${exam.start} batas=${exam.end} paket=${exam.packageId || "-"} soal=${(data.examQuestions ?? []).filter((q) => q.examId === exam.id).length}`);
console.log("Paket:", pkg.name, "→", bank.length, "soal");

const copied = bank.map((q) => ({
  id: `eq${Math.random().toString(36).slice(2, 10)}`,
  examId: exam.id,
  type: q.type,
  level: q.level,
  text: q.text,
  options: q.options,
  // Field kosong sengaja dipakai untuk membuktikan simpan tidak gagal lagi.
  image: q.image,
  optionImages: q.optionImages,
  answer: q.answer,
  points: q.points,
  explanation: q.explanation,
}));

// 1. Uji ubah jam: tulis jam percobaan.
const testStart = "06:55";
const testEnd = "08:25";
await updateDoc(REF, {
  exams: data.exams.map((e) => (e.id === exam.id ? { ...e, start: testStart, end: testEnd, packageId: pkg.id, questions: copied.length } : e)),
  examQuestions: [...(data.examQuestions ?? []).filter((q) => q.examId !== exam.id), ...copied],
});

let check = await getDoc(REF);
let e1 = check.data().exams.find((e) => e.id === exam.id);
let q1 = check.data().examQuestions.filter((q) => q.examId === exam.id);
console.log("SIMPAN JAM:", `mulai=${e1.start} batas=${e1.end} paket=${e1.packageId} soal=${q1.length}`, e1.start === testStart && e1.end === testEnd ? "OK" : "GAGAL");

// 2. Kembalikan jam ke nilai semula, paket dan soal tetap terpasang.
await updateDoc(REF, { exams: check.data().exams.map((e) => (e.id === exam.id ? { ...e, start: exam.start, end: exam.end } : e)) });
check = await getDoc(REF);
e1 = check.data().exams.find((e) => e.id === exam.id);
console.log("AKHIR:", `tanggal=${e1.date} mulai=${e1.start} batas=${e1.end} status=${e1.status} paket=${e1.packageId} soal=${q1.length} token=${e1.token}`);
process.exit(0);
