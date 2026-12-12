import { useState } from "react";
import { useStore } from "../store";
import { ADMIN_SESSION_KEY } from "../auth";

export default function AdminLogin({ onLogin }: { onLogin: (userId: string) => void }) {
  const { data, notify } = useStore();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = data.users.find(
      (u) =>
        u.status === "Aktif" &&
        (u.username === username.trim() || u.email === username.trim()) &&
        u.password === password,
    );
    if (!found) {
      setError("Username atau password salah.");
      notify("Login gagal.", "error");
      return;
    }
    localStorage.setItem(ADMIN_SESSION_KEY, found.id);
    onLogin(found.id);
    notify(`Selamat datang, ${found.name}.`, "success");
  };

  return (
    <div className="min-h-screen grid place-items-center bg-ink-950 px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-2xl border border-white/10 bg-ink-900 p-6 space-y-4 shadow-luxe"
      >
        <div className="text-center space-y-1">
          <p className="text-[11px] uppercase tracking-[0.2em] text-gold-500">SMPN 0 Blitar</p>
          <h1 className="font-display text-xl text-slate-50">Masuk Pengelola</h1>
          <p className="text-xs text-slate-400">Gunakan akun administrator sekolah.</p>
        </div>
        {error && (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </p>
        )}
        <label className="block space-y-1.5">
          <span className="text-xs text-slate-400">Username / Email</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm outline-none focus:border-gold-500/40"
            autoFocus
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs text-slate-400">Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm outline-none focus:border-gold-500/40"
          />
        </label>
        <button
          type="submit"
          className="w-full rounded-xl bg-gold-500 px-3 py-2.5 text-sm font-semibold text-ink-950 hover:bg-gold-400 transition"
        >
          Masuk
        </button>
        <p className="text-center text-[11px] text-slate-500">
          Default: admin / 12345678
        </p>
      </form>
    </div>
  );
}
