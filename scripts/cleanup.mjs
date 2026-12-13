/** Hapus field uji `_checkAt` dari schools/main. Jalankan: node scripts/cleanup.mjs */
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { initializeFirestore, doc, updateDoc, deleteField } from "firebase/firestore";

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
await updateDoc(doc(db, "schools", "main"), { _checkAt: deleteField() });
console.log("Field uji dihapus.");
process.exit(0);
