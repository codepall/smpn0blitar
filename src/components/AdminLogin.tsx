import { useState } from "react";
import { useStore } from "../store";
import { auth } from "../firebase";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from "firebase/auth";

export default function AdminLogin() {
  const { data, notify } = useStore();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const hasUsers = data.users.length > 0;

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      notify("Berhasil masuk.", "success");
    } catch (err: any) {
      setError("Email atau password salah.");
      notify("Login gagal.", "error");
    } finally {
      setBusy(false);
    }
  };

  const submitSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      notify("Akun admin dibuat.", "success");
    } catch (err: any) {
      setError(err?.message || "Gagal membuat akun.");
      notify("Pembuatan akun gagal.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center bg-ink-950 px-4">
      <form
        onSubmit={mode === "login" ? submitLogin : submitSignup}
        className="w-full max-w-sm rounded-2xl border border-white/10 bg-ink-900 p-6 space-y-4 shadow-luxe"
      >
        <div className="text-center space-y-1">
          <p className="text-[11px] uppercase tracking-[0.2em] text-gold-500">SMPN 0 Blitar</p>
          <h1 className="font-display text-xl text-slate-50">
            {mode === "login" ? "Masuk Pengelola" : "Buat Admin Pertama"}
          </h1>
          <p className="text-xs text-slate-400">
            {mode === "login"
              ? "Gunakan akun administrator sekolah."
              : "Hanya untuk akun admin pertama."}
          </p>
        </div>
        {error && (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </p>
        )}
        {mode === "signup" && (
          <label className="block space-y-1.5">
            <span className="text-xs text-slate-400">Nama</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm outline-none focus:border-gold-500/40"
              required
            />
          </label>
        )}
        <label className="block space-y-1.5">
          <span className="text-xs text-slate-400">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm outline-none focus:border-gold-500/40"
            autoFocus
            required
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs text-slate-400">Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm outline-none focus:border-gold-500/40"
            required
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-gold-500 px-3 py-2.5 text-sm font-semibold text-ink-950 hover:bg-gold-400 transition disabled:opacity-60"
        >
          {busy ? "Memproses…" : mode === "login" ? "Masuk" : "Buat Akun"}
        </button>
        {!hasUsers && (
          <button
            type="button"
            onClick={() => setMode(mode === "login" ? "signup" : "login")}
            className="w-full text-center text-[11px] text-slate-500 hover:text-slate-300"
          >
            {mode === "login" ? "Belum ada akun? Buat admin pertama" : "Sudah punya akun? Masuk"}
          </button>
        )}
      </form>
    </div>
  );
}
