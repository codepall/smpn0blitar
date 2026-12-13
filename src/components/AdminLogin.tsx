import { useState } from "react";
import { auth } from "../firebase";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";

/** Akun siswa memakai domain ini dan tidak boleh masuk halaman pengelola. */
const STUDENT_DOMAIN = "@murid.smpn0blitar.sch.id";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (email.trim().toLowerCase().endsWith(STUDENT_DOMAIN)) {
        setError("Akun siswa tidak boleh masuk halaman pengelola.");
        return;
      }
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      if ((credential.user.email ?? "").toLowerCase().endsWith(STUDENT_DOMAIN)) {
        await signOut(auth);
        setError("Akun siswa tidak boleh masuk halaman pengelola.");
      }
    } catch (err: any) {
      setError("Email atau password salah.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center bg-ink-950 px-4">
      <form
        onSubmit={submitLogin}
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
          {busy ? "Memproses…" : "Masuk"}
        </button>
      </form>
    </div>
  );
}
