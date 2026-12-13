/**
 * Buat akun login Firebase Auth untuk setiap pengguna (siswa/guru) di schools/main.
 * Email siswa: <username>@murid.smpn0blitar.sch.id
 * Kata sandi: sama dengan kata sandi di aplikasi.
 * Jalankan: node scripts/create-portal-accounts.mjs
 */
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { initializeFirestore, doc, getDoc } from "firebase/firestore";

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

const data = (await getDoc(doc(db, "schools", "main"))).data();
const users = (data.users ?? []).filter((u) => u.role === "Murid" && u.username);

let created = 0;
let existed = 0;
let failed = 0;
for (const u of users) {
  const email = String(u.username).trim().toLowerCase() + DOMAIN;
  const password = String(u.password ?? "12345678");
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${config.apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: false }),
  });
  const body = await res.json();
  if (res.ok) {
    created += 1;
    console.log(`dibuat: ${email}`);
  } else if (body?.error?.message === "EMAIL_EXISTS") {
    existed += 1;
    console.log(`sudah ada: ${email}`);
  } else {
    failed += 1;
    console.log(`gagal: ${email} → ${body?.error?.message ?? res.status}`);
  }
}
console.log(`Selesai. dibuat=${created} sudah_ada=${existed} gagal=${failed}`);
process.exit(0);
