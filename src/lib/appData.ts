import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { seed } from "../data/seed";
import { migrate } from "../store";
import type { AppData } from "../types";

const REF = doc(db, "schools", "main");

export function subscribeAppData(cb: (data: AppData) => void): () => void {
  return onSnapshot(
    REF,
    (snap) => {
      if (snap.exists()) {
        cb(migrate(snap.data()));
      } else {
        setDoc(REF, seed).catch(() => {
          /* ignore */ 
        });
        cb(seed);
      }
    },
    () => {
      cb(seed);
    },
  );
}

export function saveAppData(data: AppData): void {
  setDoc(REF, data).catch(() => {
    /* ignore */ 
  });
}
