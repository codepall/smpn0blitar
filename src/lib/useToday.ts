import { useEffect, useState } from "react";

/** Tanggal hari ini menurut zona waktu sekolah (WIB), format YYYY-MM-DD. */
export const todayJakarta = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

/** Tanggal hari ini yang ikut berganti saat lewat tengah malam. */
export function useToday() {
  const [today, setToday] = useState(todayJakarta);
  useEffect(() => {
    const timer = setInterval(() => setToday(todayJakarta()), 15000);
    return () => clearInterval(timer);
  }, []);
  return today;
}
