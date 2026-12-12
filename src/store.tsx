import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { seed } from "./data/seed";
import type { AppData, SchoolProfile, ServiceSettings } from "./types";

export const STORAGE_KEY = "smpn2-blitar-v9";
const KEY = STORAGE_KEY;
// Kunci lama dibuang agar kuota localStorage tidak penuh.
const LEGACY_KEYS = ["smpn2-blitar-v1", "smpn2-blitar-v2", "smpn2-blitar-v3", "smpn2-blitar-v4", "smpn2-blitar-v5", "smpn2-blitar-v6", "smpn2-blitar-v7", "smpn2-blitar-v8", "smpn2-blitar-v10", "nusantara-school-v1"];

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
  save: <K extends ListKey>(key: K, item: AppData[K][number]) => void;
  replace: <K extends ListKey>(key: K, items: AppData[K]) => void;
  remove: <K extends ListKey>(key: K, id: string) => void;
  setProfile: (p: SchoolProfile) => void;
  setServices: (s: ServiceSettings) => void;
  setSubjectJp: (jp: Record<string, number>) => void;
  reset: () => void;
  toasts: Toast[];
  notify: (message: string, tone?: Toast["tone"]) => void;
}

const Ctx = createContext<StoreContext | null>(null);

function load(): AppData {
  LEGACY_KEYS.forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  });
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.students && parsed.profile) {
        // Isi modul baru bila data tersimpan berasal dari versi lama.
        const merged = { ...seed, ...parsed } as AppData;
        // Pastikan kelas 7A–9I selalu ada (gabung berdasarkan id, jangan duplikat).
        const classMap = new Map<string, any>((merged.classes || []).map((c: any) => [c.id, c]));
        for (const c of seed.classes) if (!classMap.has(c.id)) classMap.set(c.id, c);
        merged.classes = [...classMap.values()];
        // Jangan hapus data jadwal yang sudah ada.
        if (!merged.schedule || !Array.isArray(merged.schedule)) merged.schedule = seed.schedule;
        // Migrasi peran lama "Siswa" ke "Murid".
        if (Array.isArray(merged.users)) {
          merged.users = merged.users.map((u: any) => (u.role === "Siswa" ? { ...u, role: "Murid" } : u));
        }
        // Migrasi nama sekolah lama ke nama baru.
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
    }
  } catch {
    /* ignore corrupt storage */
  }
  return seed;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(load);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Simpan dengan jeda: data besar, jangan stringify di setiap perubahan.
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(data));
      } catch {
        // Kuota penuh: buang kunci lama lalu coba sekali lagi.
        LEGACY_KEYS.forEach((k) => {
          try {
            localStorage.removeItem(k);
          } catch {
            /* ignore */
          }
        });
        try {
          localStorage.setItem(KEY, JSON.stringify(data));
        } catch {
          /* keep working in memory */
        }
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [data]);

  const notify = useCallback((message: string, tone: Toast["tone"] = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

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

  const replace = useCallback(<K extends ListKey>(key: K, items: AppData[K]) => {
    setData((d) => ({ ...d, [key]: items } as AppData));
  }, []);

  const remove = useCallback(<K extends ListKey>(key: K, id: string) => {
    setData((d) => ({ ...d, [key]: (d[key] as any[]).filter((x) => x.id !== id) } as AppData));
  }, []);

  const setProfile = useCallback((p: SchoolProfile) => setData((d) => ({ ...d, profile: p })), []);
  const setServices = useCallback(
    (s: ServiceSettings) => setData((d) => ({ ...d, serviceSettings: s })),
    [],
  );
  const setSubjectJp = useCallback(
    (jp: Record<string, number>) => setData((d) => ({ ...d, subjectJp: jp })),
    [],
  );
  const reset = useCallback(() => setData(seed), []);

  const value = useMemo(
    () => ({ data, save, replace, remove, setProfile, setServices, setSubjectJp, reset, toasts, notify }),
    [data, save, replace, remove, setProfile, setServices, setSubjectJp, reset, toasts, notify],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

export const uid = (prefix: string) => `${prefix}${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
