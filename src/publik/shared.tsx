import { useMemo, useState, type ReactNode } from "react";
import { LogIn, LogOut, X, UserRound, ShieldCheck, ArrowLeft } from "lucide-react";
import { seed } from "../data/seed";
import { STORAGE_KEY } from "../store";
import type { AppData, UserAccount } from "../types";

export type ServiceKey = "uks" | "kantin" | "perpustakaan";

export const loadData = (): AppData => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.students) {
        const merged = { ...seed, ...parsed } as AppData;
        if (Array.isArray(merged.users)) merged.users = merged.users.map((u: any) => (u.role === "Siswa" ? { ...u, role: "Murid" } : u));
        return merged;
      }
    }
  } catch {
    /* pakai data contoh */
  }
  return seed;
};

export const persist = (data: AppData) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* biarkan tampil di memori */
  }
};

export const SESSION_KEY = "publik-session";
export const todayISO = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

/** Data dan sesi login yang dipakai ketiga situs layanan publik. */
export function usePublicSite() {
  const [data, setData] = useState<AppData>(loadData);
  const [username, setUsername] = useState<string>(() => sessionStorage.getItem(SESSION_KEY) ?? "");
  const [loginOpen, setLoginOpen] = useState(false);

  const user: UserAccount | undefined = useMemo(
    () =>
      data.users.find(
        (u) => (u.username ?? "").toLowerCase() === username.toLowerCase() && u.status === "Aktif",
      ),
    [data.users, username],
  );
  const student = useMemo(
    () => (user?.studentId ? data.students.find((s) => s.id === user.studentId) : undefined),
    [data.students, user],
  );
  const teacher = useMemo(
    () => (user ? data.teachers.find((t) => t.name === user.name) : undefined),
    [data.teachers, user],
  );
  const classById = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);
  const teacherById = useMemo(() => new Map(data.teachers.map((t) => [t.id, t.name])), [data.teachers]);
  const studentById = useMemo(() => new Map(data.students.map((s) => [s.id, s])), [data.students]);

  const update = (next: AppData) => {
    setData(next);
    persist(next);
  };

  const logout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setUsername("");
  };

  return {
    data,
    update,
    user,
    student,
    teacher,
    classById,
    teacherById,
    studentById,
    loginOpen,
    setLoginOpen,
    logout,
    loginUser: (name: string) => {
      sessionStorage.setItem(SESSION_KEY, name);
      setUsername(name);
    },
  };
}

type Site = ReturnType<typeof usePublicSite>;

export function SiteShell({
  title,
  subtitle,
  nav,
  active,
  onNavigate,
  site,
  homeHref = "/publik.html",
  children,
}: {
  title: string;
  subtitle: string;
  nav: { key: string; label: string }[];
  active: string;
  onNavigate: (key: string) => void;
  site: Site;
  homeHref?: string;
  children: ReactNode;
}) {
  const { user, logout, setLoginOpen } = site;
  return (
    <div className="ref-site">
      <header className="sticky top-0 z-30 border-b ref-line bg-[#F7F8FC]/95 backdrop-blur">
        <div className="ref-wrap flex min-h-[76px] items-center gap-3 py-3">
          <a href={homeHref} className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full border ref-line bg-[#FFFFFF] text-lg font-bold ref-accent">
              S2
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-bold">SMPN 0 Blitar</span>
              <span className="ref-muted block text-[11px]">{subtitle}</span>
            </span>
          </a>
          <nav className="ml-auto hidden items-center gap-1 lg:flex">
            {nav.map((item) => (
              <button
                key={item.key}
                onClick={() => onNavigate(item.key)}
                className={`rounded-md px-2.5 py-2 text-[13px] ${
                  active === item.key ? "ref-accent" : "ref-muted hover:text-[#5B60D6]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
          {user ? (
            <div className="ml-auto flex items-center gap-2 lg:ml-3">
              <div className="hidden text-right leading-tight sm:block">
                <p className="max-w-[150px] truncate text-xs font-semibold">{user.name}</p>
                <p className="ref-muted text-[10px]">{user.role}</p>
              </div>
              <button onClick={logout} className="ref-btn px-2.5 py-1.5 text-xs">
                <LogOut size={13} /> Keluar
              </button>
            </div>
          ) : (
            <button onClick={() => setLoginOpen(true)} className="ref-btn ref-btn-primary ml-auto text-xs">
              <LogIn size={14} /> Masuk
            </button>
          )}
        </div>
        <div className="ref-wrap flex gap-1 overflow-x-auto pb-2 lg:hidden">
          {nav.map((item) => (
            <button
              key={item.key}
              onClick={() => onNavigate(item.key)}
              className={`shrink-0 rounded-md px-2.5 py-1.5 text-[11px] ${
                active === item.key ? "ref-accent" : "ref-muted"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="ref-wrap py-6 md:py-9">{children}</main>

      <footer className="ref-line mt-10 border-t">
        <div className="ref-wrap flex flex-col gap-2 py-5 text-[12px] ref-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 SMPN 0 Blitar · {title}</p>
          <p className="inline-flex items-center gap-1.5">
            <ShieldCheck size={13} /> Situs resmi SMPN 0 Blitar
          </p>
        </div>
      </footer>

      <LoginDialog site={site} />
    </div>
  );
}

function LoginDialog({ site }: { site: Site }) {
  const { data, loginOpen, setLoginOpen, loginUser } = site;
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  if (!loginOpen) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = data.users.find(
      (u) => (u.username ?? "").toLowerCase() === name.trim().toLowerCase() && u.password === password,
    );
    if (!found) return setError("Username atau kata sandi salah.");
    if (found.status !== "Aktif") return setError("Akun ini nonaktif. Hubungi administrator.");
    loginUser(found.username ?? "");
    setLoginOpen(false);
    setName("");
    setPassword("");
    setError("");
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={() => setLoginOpen(false)} />
      <div className="relative w-full max-w-sm rounded-2xl border ref-line bg-[#FFFFFF] p-5">
        <button
          onClick={() => setLoginOpen(false)}
          className="absolute right-3 top-3 rounded-md p-1.5 ref-muted hover:text-white"
          aria-label="Tutup"
        >
          <X size={16} />
        </button>
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#EFF1F7] ref-accent">
            <UserRound size={17} />
          </span>
          <div>
            <p className="text-sm font-semibold">Masuk Layanan Sekolah</p>
            <p className="ref-muted text-[11px]">Siswa, guru, atau petugas sekolah.</p>
          </div>
        </div>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <label className="block">
            <span className="ref-muted mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em]">Username / NISN</span>
            <input className="ref-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="0111261001" />
          </label>
          <label className="block">
            <span className="ref-muted mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em]">Kata sandi</span>
            <input
              type="password"
              className="ref-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="12345678"
            />
          </label>
          {error && <p className="text-[11px] text-[#ffb8af]">{error}</p>}
          <button type="submit" className="ref-btn ref-btn-primary w-full">
            <LogIn size={15} /> Masuk
          </button>
        </form>
      </div>
    </div>
  );
}

export function BackLink({ href = "/publik.html", label = "Semua layanan" }: { href?: string; label?: string }) {
  return (
    <a href={href} className="ref-muted mb-4 inline-flex items-center gap-1.5 text-xs hover:text-[#5B60D6]">
      <ArrowLeft size={13} /> {label}
    </a>
  );
}

export function SiteHero({ eyebrow, title, intro }: { eyebrow: string; title: string; intro: string }) {
  return (
    <section className="ref-card overflow-hidden p-6 md:p-8">
      <p className="ref-accent text-[11px] font-semibold uppercase tracking-[0.22em]">{eyebrow}</p>
      <h1 className="mt-2 max-w-3xl text-3xl md:text-5xl">{title}</h1>
      <p className="ref-muted mt-3 max-w-2xl text-sm">{intro}</p>
    </section>
  );
}

export function Section({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children: ReactNode;
}) {
  return (
    <section className="ref-card p-5">
      <div className="mb-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {desc && <p className="ref-muted mt-0.5 text-xs">{desc}</p>}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="ref-muted text-xs">{children}</p>;
}
