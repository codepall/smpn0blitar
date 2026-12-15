import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Aplikasi Firebase terpisah untuk Portal E-Ujian. Sesi login portal disimpan
// terpisah dari sesi halaman pengelola, sehingga login/logout di satu tab tidak
// mengeluarkan pengguna di tab lain pada browser yang sama.
export const portalApp = initializeApp(firebaseConfig, "eujian-portal");
export const portalAuth = getAuth(portalApp);
export const portalDb = initializeFirestore(portalApp, { ignoreUndefinedProperties: true });
