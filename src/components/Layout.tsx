import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, GraduationCap, School, CalendarDays, ClipboardList, CalendarCheck,
  BookOpen, Megaphone, Settings, Menu, X, Bell, Search, ChevronRight,
  CheckCircle2, AlertCircle, Info, LogOut, Sparkles, ShoppingBasket, HeartPulse,
  FileText, ScanLine, FileCheck2, UserCog, BellRing, ShieldAlert, LibraryBig,
  BarChart3, CalendarRange, BookMarked, HeartHandshake, Globe2,
} from "lucide-react";
import { useStore } from "../store";
import { useAdminAuth } from "../auth";
import { Avatar } from "./ui";

const groups = [
  {
    label: "Ringkasan",
    items: [{ to: "/", label: "Dasbor", icon: LayoutDashboard }],
  },
  {
    label: "Akademik",
    items: [
      { to: "/siswa", label: "Siswa & Kelas", icon: Users },
      { to: "/guru", label: "Guru & Staf", icon: GraduationCap },
      { to: "/jadwal", label: "Jadwal Pelajaran", icon: CalendarDays },
      { to: "/beban-mengajar", label: "Beban Mengajar", icon: BarChart3 },
      { to: "/guru-wali", label: "Guru Wali", icon: HeartHandshake },
      { to: "/presensi", label: "Presensi", icon: CalendarCheck },
    ],
  },
  {
    label: "Layanan E-Sekolah",
    items: [
      { to: "/e-presensi", label: "E-Presensi", icon: ScanLine },
      { to: "/e-ujian", label: "E-Ujian", icon: FileText },
      { to: "/e-rapor", label: "E-Rapor", icon: FileCheck2 },
      { to: "/notifikasi-orang-tua", label: "Notifikasi Orang Tua", icon: BellRing },
      { to: "/tata-tertib", label: "Poin Tata Tertib", icon: ShieldAlert },
      { to: "/kalender", label: "Kalender Akademik", icon: CalendarRange },
    ],
  },
  {
    label: "Layanan Sekolah",
    items: [
      { to: "/perpustakaan", label: "Perpustakaan", icon: BookMarked },
      { to: "/kantin", label: "Kantin", icon: ShoppingBasket },
      { to: "/uks", label: "UKS", icon: HeartPulse },
      { to: "/ekstrakurikuler", label: "Ekstrakurikuler", icon: Users },
    ],
  },
  {
    label: "Informasi",
    items: [{ to: "/pengumuman", label: "Pengumuman", icon: Megaphone }],
  },
  {
    label: "Sistem",
    items: [
      { to: "/konten-publik", label: "Konten Publik", icon: Globe2 },
      { to: "/pengguna", label: "Manajemen Pengguna", icon: UserCog },
      { to: "/pengaturan", label: "Pengaturan", icon: Settings },
    ],
  },
];

const pageTitles: Record<string, string> = {
  "/": "Dasbor",
  "/siswa": "Data Siswa",
  "/guru": "Guru & Staf",
  "/kelas": "Kelas",
  "/jadwal": "Jadwal Pelajaran",
  "/beban-mengajar": "Beban Mengajar",
  "/bank-soal": "Bank Soal",
  "/tata-tertib": "Poin Tata Tertib",
  "/kalender": "Kalender Akademik",
  "/nilai": "Nilai Akademik",
  "/presensi": "Presensi",
  "/perpustakaan": "Perpustakaan",
  "/pengumuman": "Pengumuman",
  "/pengaturan": "Pengaturan",
  "/kantin": "Kantin Sekolah",
  "/uks": "Unit Kesehatan Sekolah",
  "/e-ujian": "E-Ujian",
  "/e-rapor": "E-Rapor",
  "/e-presensi": "E-Presensi",
  "/notifikasi-orang-tua": "Notifikasi Orang Tua",
  "/pengguna": "Manajemen Pengguna",
  "/guru-wali": "Guru Wali",
  "/konten-publik": "Konten Publik",
  "/ekstrakurikuler": "Ekstrakurikuler",
};

export default function Layout() {
  const { data, toasts } = useStore();
  const { user, logout } = useAdminAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
    setQuery("");
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const pages = groups.flatMap((g) => g.items).filter((i) => i.label.toLowerCase().includes(q));
    const students = data.students
      .filter((s) => s.name.toLowerCase().includes(q) || s.nis.includes(q))
      .slice(0, 4)
      .map((s) => ({ id: s.id, label: s.name, sub: `Siswa · ${s.nis}`, to: "/siswa" }));
    const teachers = data.teachers
      .filter((t) => t.name.toLowerCase().includes(q))
      .slice(0, 3)
      .map((t) => ({ id: t.id, label: t.name, sub: `Guru · ${t.subject}`, to: "/guru" }));
    return [...pages.map((p) => ({ id: p.to, label: p.label, sub: "Halaman", to: p.to })), ...students, ...teachers];
  }, [query, data]);

  const SidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-6 h-[76px] shrink-0">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 grid place-items-center shadow-[0_8px_22px_-8px_rgba(91,96,214,0.7)]">
          <span className="font-display text-xl text-white font-bold">S2</span>
        </div>
        <div className="leading-tight">
          <p className="font-display text-lg text-slate-50 tracking-wide">SMPN 0 Blitar</p>
          <p className="text-[10px] uppercase tracking-[0.24em] text-gold-500/80">Sistem Sekolah</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-4 pb-4 space-y-6">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-[10px] uppercase tracking-[0.22em] text-slate-500">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === "/"}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                      isActive
                        ? "bg-white/[0.07] text-slate-50"
                        : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r bg-gradient-to-b from-gold-300 to-gold-600" />
                      )}
                      <Icon size={18} className={isActive ? "text-gold-400" : "text-slate-500 group-hover:text-slate-300"} />
                      <span className="flex-1">{label}</span>
                      {isActive && <ChevronRight size={14} className="text-gold-500/70" />}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 shrink-0">
        <div className="rounded-2xl border border-gold-500/20 bg-gradient-to-br from-gold-500/[0.12] to-transparent p-4">
          <div className="flex items-center gap-2 text-gold-300 mb-1.5">
            <Sparkles size={14} />
            <span className="text-[11px] uppercase tracking-[0.18em]">Tahun Ajaran</span>
          </div>
          <p className="font-display text-xl text-slate-50">{data.profile.academicYear}</p>
          <p className="text-xs text-slate-400">Semester {data.profile.semester}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[272px] flex-col border-r border-white/[0.06] bg-ink-900/80 backdrop-blur-xl z-30">
        {SidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative h-full w-[280px] border-r border-white/10 bg-ink-900 animate-fadeUp">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 p-2 rounded-lg text-slate-400 hover:bg-white/[0.06]"
            >
              <X size={18} />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      <div className="lg:pl-[272px]">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-[76px] border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
          <div className="flex h-full items-center gap-3 px-4 md:px-8">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-xl border border-white/10 p-2.5 text-slate-300 hover:bg-white/[0.05]"
            >
              <Menu size={18} />
            </button>

            <div className="hidden md:block">
              <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">SMPN 0 Blitar</p>
              <p className="text-sm text-slate-200 font-medium">{pageTitles[location.pathname] ?? "Dasbor"}</p>
            </div>

            <button
              onClick={() => setSearchOpen(true)}
              className="ml-auto flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-slate-500 hover:border-gold-500/30 hover:text-slate-300 transition w-10 md:w-64 justify-center md:justify-start"
            >
              <Search size={16} />
              <span className="hidden md:inline flex-1 text-left truncate whitespace-nowrap">Cari siswa, guru, halaman…</span>
              <kbd className="hidden md:inline text-[10px] border border-white/15 rounded px-1.5 py-0.5 text-slate-500">⌘K</kbd>
            </button>

            <NavLink
              to="/pengumuman"
              className="relative rounded-xl border border-white/10 p-2.5 text-slate-300 hover:bg-white/[0.05] transition"
              aria-label="Pengumuman"
            >
              <Bell size={18} />
              <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-gold-500 text-[10px] font-semibold text-ink-950 grid place-items-center">
                {data.announcements.filter((a) => a.pinned).length}
              </span>
            </NavLink>

            <div className="flex items-center gap-2.5 pl-3 ml-1 border-l border-white/10">
              <Avatar name={user.name} size="sm" />
              <div className="hidden xl:block leading-tight">
                <p className="text-sm text-slate-200">{user.name}</p>
                <p className="text-[11px] text-slate-500">{user.role}</p>
              </div>
              <button
                onClick={logout}
                className="rounded-xl border border-white/10 p-2.5 text-slate-300 hover:bg-white/[0.05] transition"
                aria-label="Keluar"
                title="Keluar"
              >
                <LogOut size={18} />
              </button>
            </div>
          </div>
        </header>

        <main className="px-4 md:px-8 py-7 md:py-9 max-w-[1500px] mx-auto">
          <Outlet />
        </main>

        <footer className="px-4 md:px-8 py-6 border-t border-white/[0.05] flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            © 2026 {data.profile.name}. Sistem Informasi Sekolah.
          </p>
          <p className="text-xs text-slate-600">Dibuat untuk keunggulan akademik</p>
        </footer>
      </div>

      {/* Search palette */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
          <div className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" onClick={() => setSearchOpen(false)} />
          <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-ink-900 shadow-luxe animate-fadeUp overflow-hidden">
            <div className="flex items-center gap-3 px-4 border-b border-white/[0.07]">
              <Search size={18} className="text-slate-500" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari…"
                className="flex-1 bg-transparent py-4 text-sm outline-none placeholder:text-slate-500"
              />
              <kbd className="text-[10px] border border-white/15 rounded px-1.5 py-0.5 text-slate-500">ESC</kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {results.length === 0 ? (
                <p className="px-3 py-6 text-sm text-slate-500 text-center">
                  {query ? "Tidak ada hasil." : "Ketik nama siswa, guru, atau halaman."}
                </p>
              ) : (
                results.map((r) => (
                  <button
                    key={r.to + r.label}
                    onClick={() => navigate(r.to)}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/[0.05] transition"
                  >
                    <ChevronRight size={14} className="text-gold-500/70" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm text-slate-200 truncate">{r.label}</span>
                      <span className="block text-[11px] text-slate-500">{r.sub}</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed bottom-5 right-5 z-[60] space-y-2 w-[min(360px,calc(100vw-2.5rem))]">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flex items-start gap-3 rounded-xl border border-white/10 bg-ink-800/95 backdrop-blur px-4 py-3 shadow-luxe animate-fadeUp"
          >
            {t.tone === "success" ? (
              <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
            ) : t.tone === "error" ? (
              <AlertCircle size={18} className="text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <Info size={18} className="text-sky-400 shrink-0 mt-0.5" />
            )}
            <p className="text-sm text-slate-200">{t.message}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
