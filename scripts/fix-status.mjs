/**
 * Ujian yang jam mulainya belum tiba tidak boleh berstatus Berlangsung.
 * Sekaligus uji login siswa lewat Firebase Auth.
 * Jalankan: node scripts/fix-status.mjs
 */
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { initializeFirestore, doc, getDoc, updateDoc } from "firebase/firestore";

const DOMAIN = "@murid.smpn0blitar.sch.id";
const config = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(config);
const db = initializeFirestore(app, { ignoreUndefinedProperties: true });
await signInWithEmailAndPassword(getAuth(app), process.env.FIREBASE_TEST_EMAIL, process.env.FIREBASE_TEST_PASSWORD);

const now = new Date();
const today = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
const time = now.toLocaleTimeString("en-GB", { timeZone: "Asia/Jakarta", hour12: false, hour: "2-digit", minute: "2-digit" });
console.log(`Sekarang WIB: ${today} ${time}`);

const REF = doc(db, "schools", "main");
const data = (await getDoc(REF)).data();
const exams = (data.exams ?? []).map((e) => {
  const later = Boolean(e.date && e.start) && `${e.date} ${e.start}` > `${today} ${time}`;
  if (e.status === "Berlangsung" && later) {
    console.log(`reset: ${e.title} (mulai ${e.start}) Berlangsung → Terjadwal`);
    return { ...e, status: "Terjadwal" };
  }
  return e;
});
await updateDoc(REF, { exams });

// Uji login satu siswa.
const murid = (data.users ?? []).find((u) => u.role === "Murid" && u.username);
if (murid) {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${config.apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: String(murid.username).toLowerCase() + DOMAIN, password: String(murid.password ?? "12345678"), returnSecureToken: true }),
  });
  const body = await res.json();
  console.log(res.ok ? `Login siswa ${murid.username}: BERHASIL` : `Login siswa ${murid.username}: GAGAL ${body?.error?.message}`);
}
process.exit(0);
