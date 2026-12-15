import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { seed } from "./data/seed";
import type { AppData, BankQuestion, PublicSiteContent, QuestionPackage, SchoolProfile, ServiceSettings } from "./types";
import { auth, db } from "./firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDocFromServer, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import { examStatusNow, jakartaNow } from "./lib/examTime";
import { finalizeExpiredExamResults } from "./lib/examResult";
import { mergeValue } from "./lib/mergeWrite";

export const STORAGE_KEY = "smpn2-blitar-v9";
const DOC_PATH = "schools/main";
const PUBLIC_DOC_PATH = "schools/public";

let lastPublicJSON = "";

/** Bagian data sekolah yang boleh dibaca publik. Tidak memuat data pribadi siswa. */
const buildPublicPayload = (data: AppData) => ({
  profile: data.profile,
  publicSite: {
    ...data.publicSite,
    studentsCount: data.students.filter((s) => s.status === "Aktif").length,
    teachersCount: data.teachers.filter((t) => t.status === "Aktif").length,
    classesCount: data.classes.length,
  },
  announcements: data.announcements,
  canteen: data.canteen,
  books: data.books.map(({ pdfData, ...rest }) => ({
    ...rest,
    hasPdf: Boolean(pdfData),
  })),
  serviceSettings: data.serviceSettings,
  serviceOfficers: data.serviceOfficers,
  healthArticles: data.healthArticles,
  uksDuties: data.uksDuties,
});

/** Simpan salinan data publik untuk situs tanpa login. */
export function publishPublicData(data: AppData) {
  const payload = buildPublicPayload(data);
  const serialized = JSON.stringify(payload);
  if (serialized === lastPublicJSON) return;
  lastPublicJSON = serialized;
  setDoc(doc(db, PUBLIC_DOC_PATH), payload).catch((err) => {
    console.error("Gagal menyimpan data publik:", err?.code || err?.message || err);
  });
}

type ListKey = {
  [K in keyof AppData]: AppData[K] extends Array<any> ? K : never;
}[keyof AppData];

interface Toast {
  id: number;
  message: string;
  tone: "success" | "error" | "info";
}

interface StoreContext {
  data: AppData;
  ready: boolean;
  /** true hanya bila data sekolah benar-benar terbaca dari server. */
  canSave: boolean;
  save: <K extends ListKey>(key: K, item: AppData[K][number]) => void;
  replace: <K extends ListKey>(key: K, items: AppData[K]) => void;
  remove: <K extends ListKey>(key: K, id: string) => void;
  setProfile: (p: SchoolProfile) => void;
  setPublicSite: (p: PublicSiteContent) => void;
  setServices: (s: ServiceSettings) => void;
  setSubjectJp: (jp: Record<string, number>) => void;
  reset: () => void;
  toasts: Toast[];
  notify: (message: string, tone?: Toast["tone"]) => void;
}

const Ctx = createContext<StoreContext | null>(null);

export function migrate(parsed: any): AppData {
  const merged = { ...seed, ...parsed } as AppData;
  const classMap = new Map<string, any>((merged.classes || []).map((c: any) => [c.id, c]));
  for (const c of seed.classes) if (!classMap.has(c.id)) classMap.set(c.id, c);
  merged.classes = [...classMap.values()];
  if (!merged.schedule || !Array.isArray(merged.schedule)) merged.schedule = seed.schedule;

  // Kelompokkan soal lama ke paket tanpa menghapus butir soal.
  const packageList: QuestionPackage[] = Array.isArray(merged.questionPackages) ? merged.questionPackages : [];
  const packageById = new Map(packageList.map((p) => [p.id, p]));
  const packageByKey = new Map(packageList.map((p) => [`${p.subject}|${p.level}`, p]));
  const packages = [...packageList];
  const packageFor = (subject: string, level: string) => {
    const key = `${subject}|${level}`;
    const found = packageByKey.get(key);
    if (found) return found;
    const id = `qp-${subject}-${level}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const created: QuestionPackage = {
      id: packageById.has(id) ? `${id}-${packages.length + 1}` : id,
      name: `Paket ${subject} ${level}`,
      subject,
      level: level as QuestionPackage["level"],
      description: "Paket soal lama. Ubah nama dan tujuan sesuai kebutuhan.",
      createdAt: new Date().toISOString(),
    };
    packages.push(created);
    packageByKey.set(key, created);
    packageById.set(created.id, created);
    return created;
  };
  merged.questionPackages = packages;
  merged.bankQuestions = (merged.bankQuestions ?? []).map((q: BankQuestion) => {
    if (q.packageId && packageById.has(q.packageId)) return q;
    const pkg = packageFor(q.subject || "Umum", q.level || "Kelas 7");
    return { ...q, packageId: pkg.id };
  });
  if (Array.isArray(merged.users)) {
    merged.users = merged.users.map((u: any) => (u.role === "Siswa" ? { ...u, role: "Murid" } : u));
  }
  if (merged.profile && (merged.profile.name === "SMPN 2 Blitar" || merged.profile.name === "SMP Negeri 2 Blitar")) {
    merged.profile = { ...merged.profile, name: "SMPN 0 Blitar", address: "Kota Blitar, Jawa Timur" };
  }
  if (merged.serviceSettings && typeof merged.serviceSettings === "object") {
    const migrateText = (v: any) => (typeof v === "string" ? v.replace(/SMPN 2 Blitar|SMP Negeri 2 Blitar/g, "SMPN 0 Blitar") : v);
    for (const key of Object.keys(merged.serviceSettings)) {
      const s = (merged.serviceSettings as any)[key];
      if (s && typeof s === "object") {
        for (const k of Object.keys(s)) s[k] = migrateText(s[k]);
      }
    }
  }
  return merged;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(seed);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [ready, setReady] = useState(false);
  const [canSave, setCanSave] = useState(false);
  // Pembacaan Firestore bergantung pada status masuk. Langganan dibuat ulang
  // setiap kali pengguna berganti, supaya izin baca yang belum siap tidak
  // membuat aplikasi memakai data contoh.
  const [uid, setUid] = useState<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u?.uid ?? null)), []);
  const lastWritten = useRef<string>("");
  // Perubahan lokal yang belum selesai ditulis ke Firestore.
  const pendingWrite = useRef<string | null>(null);
  // Butir yang benar-benar dihapus pengguna, agar tidak dikembalikan saat penggabungan.
  const removedRef = useRef(new Map<string, Set<string>>());

  const notify = useCallback((message: string, tone: Toast["tone"] = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  useEffect(() => {
    const ref = doc(db, DOC_PATH);
    setCanSave(false);
    setReady(false);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const merged = migrate(snap.data());
          const serialized = JSON.stringify(merged);
          // Snapshot lama tidak boleh menghapus perubahan lokal yang belum tersimpan.
          if (pendingWrite.current && serialized !== pendingWrite.current) {
            setReady(true);
            return;
          }
          setData(merged);
          lastWritten.current = serialized;
          pendingWrite.current = null;
          // Hanya bacaan dari server yang boleh menjadi dasar penyimpanan.
          // Bacaan dari cache bisa kosong saat jaringan bermasalah.
          setCanSave(!snap.metadata.fromCache);
        } else {
          // Dokumen data sekolah tidak boleh dibuat ulang dari data contoh.
          // Menulis data contoh di sini pernah menghapus seluruh data sekolah.
          console.error("Dokumen data sekolah tidak ditemukan. Penyimpanan dikunci.");
          lastWritten.current = "";
          setCanSave(false);
        }
        setReady(true);
      },
      (err) => {
        // Kegagalan baca tidak boleh membuat data seed menimpa data server.
        console.error("Gagal membaca data sekolah:", err?.code || err?.message || err);
        lastWritten.current = "";
        setCanSave(false);
        setReady(true);
      },
    );
    return () => unsub();
  }, [uid]);

  useEffect(() => {
    if (!ready || !canSave) return;
    const serialized = JSON.stringify(data);
    if (serialized === lastWritten.current) return;
    // Belum ada data server yang terbaca: jangan menulis sama sekali.
    if (!lastWritten.current) return;
    pendingWrite.current = serialized;
    const timer = setTimeout(() => {
      const ref = doc(db, DOC_PATH);
      const previous = lastWritten.current;
      const before = JSON.parse(previous) as Record<string, unknown>;
      const current = data as unknown as Record<string, unknown>;
      const changedKeys = Object.keys(data).filter(
        (key) => JSON.stringify(current[key]) !== JSON.stringify(before[key]),
      );
      // Baca dokumen terbaru lalu gabungkan daftar, agar salinan browser yang
      // usang tidak menghapus data yang sudah ada di server.
      const write = changedKeys.length === 0
        ? Promise.resolve()
        : getDocFromServer(ref).then((snap) => {
            if (!snap.exists()) throw new Error("dokumen data sekolah tidak ada");
            const server = snap.data() as Record<string, unknown>;
            const changes: Record<string, unknown> = {};
            for (const key of changedKeys) {
              changes[key] = mergeValue(current[key], server[key], removedRef.current.get(key));
            }
            return updateDoc(ref, changes).then(() => {
              for (const key of changedKeys) removedRef.current.delete(key);
            });
          });
      write
        .then(() => {
          lastWritten.current = serialized;
          if (pendingWrite.current === serialized) pendingWrite.current = null;
          // Salin bagian publik ke dokumen terpisah agar situs publik bisa membaca tanpa login.
          publishPublicData(data);
        })
        .catch((err) => {
          // Tetap jalan di memori, tetapi beri tahu agar kegagalan simpan terlihat.
          const reason = err?.code || err?.message || "tidak diketahui";
          console.error("Gagal menyimpan data sekolah ke Firestore:", reason);
          notify(`Perubahan belum tersimpan ke server: ${reason}`, "error");
          if (pendingWrite.current === serialized) pendingWrite.current = null;
        });
    }, 700);
    return () => clearTimeout(timer);
  }, [data, ready, notify]);

  // Salin data publik sekali setelah data sekolah siap dibaca.
  useEffect(() => {
    if (ready) publishPublicData(data);
  }, [ready, data]);

  // Status ujian mengikuti jadwal, dan jawaban yang lewat batas waktu dikumpulkan otomatis.
  useEffect(() => {
    if (!ready) return;
    const tick = () => {
      const now = jakartaNow();
      setData((d) => {
        let changed = false;
        const exams = d.exams.map((e) => {
          if (e.archived) return e;
          const status = examStatusNow(e, now);
          if (status === e.status) return e;
          changed = true;
          return { ...e, status };
        });
        const base = changed ? { ...d, exams } : d;
        const fixed = finalizeExpiredExamResults(base);
        return fixed.changed ? fixed.data : base;
      });
    };
    tick();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, [ready]);

  const save = useCallback(<K extends ListKey>(key: K, item: AppData[K][number]) => {
    setData((d) => {
      const list = d[key] as any[];
      const exists = list.some((x) => x.id === item.id);
      return {
        ...d,
        [key]: exists ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list],
      } as AppData;
    });
  }, []);

  // Catat butir yang dihapus agar penggabungan saat menyimpan tidak mengembalikannya.
  const noteRemoved = useCallback((key: string, ids: string[]) => {
    if (ids.length === 0) return;
    const set = removedRef.current.get(key) ?? new Set<string>();
    for (const id of ids) set.add(id);
    removedRef.current.set(key, set);
  }, []);

  const replace = useCallback(<K extends ListKey>(key: K, items: AppData[K]) => {
    setData((d) => {
      const keep = new Set((items as any[]).map((x) => String(x?.id)));
      noteRemoved(key, (d[key] as any[]).map((x) => String(x?.id)).filter((id) => !keep.has(id)));
      return { ...d, [key]: items } as AppData;
    });
  }, [noteRemoved]);

  const remove = useCallback(<K extends ListKey>(key: K, id: string) => {
    noteRemoved(key, [id]);
    setData((d) => ({ ...d, [key]: (d[key] as any[]).filter((x) => x.id !== id) } as AppData));
  }, [noteRemoved]);

  const setProfile = useCallback((p: SchoolProfile) => setData((d) => ({ ...d, profile: p })), []);
  const setPublicSite = useCallback(
    (p: PublicSiteContent) => setData((d) => ({ ...d, publicSite: p })),
    [],
  );
  const setServices = useCallback(
    (s: ServiceSettings) => setData((d) => ({ ...d, serviceSettings: s })),
    [],
  );
  const setSubjectJp = useCallback(
    (jp: Record<string, number>) => setData((d) => ({ ...d, subjectJp: jp })),
    [],
  );
  const reset = useCallback(() => {
    setData((d) => {
      for (const key of Object.keys(d) as (keyof AppData)[]) {
        const list = d[key];
        if (Array.isArray(list)) noteRemoved(key, list.map((x: any) => String(x?.id)));
      }
      return seed;
    });
  }, [noteRemoved]);

  const value = useMemo(
    () => ({ data, ready, canSave, save, replace, remove, setProfile, setPublicSite, setServices, setSubjectJp, reset, toasts, notify }),
    [data, ready, canSave, save, replace, remove, setProfile, setPublicSite, setServices, setSubjectJp, reset, toasts, notify],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

export const uid = (prefix: string) => `${prefix}${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
