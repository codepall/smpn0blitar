import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { StoreProvider, useStore } from "./store";
import { AdminAuthProvider } from "./auth";
import AdminLogin from "./components/AdminLogin";
import { DialogHost, confirmDialog } from "./lib/dialog";
import { auth } from "./firebase";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import "./index.css";

function AdminGate() {
  const { data, save, ready, canSave } = useStore();
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthUser(u);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    // Tunggu data sekolah selesai dibaca dari Firestore sebelum membuat akun.
    // Jika tidak, data seed kosong bisa menimpa data sekolah yang sudah ada.
    if (!ready || !canSave) return;
    if (!authUser) return;
    // Akun siswa tidak boleh menjadi pengguna halaman pengelola. Jangan keluar
    // otomatis agar sesi di tab lain tidak ikut terputus.
    if ((authUser.email ?? "").toLowerCase().endsWith("@murid.smpn0blitar.sch.id")) return;
    const exists = data.users.some((u) => u.id === authUser.uid || u.email === authUser.email);
    if (!exists) {
      save("users", {
        id: authUser.uid,
        name: authUser.displayName || authUser.email || "Admin",
        email: authUser.email || "",
        role: "Admin",
        status: "Aktif",
        lastLogin: new Date().toISOString(),
        username: authUser.email || "",
      });
    }
  }, [ready, canSave, authUser, data.users, save]);

  const appUser =
    authUser &&
    (data.users.find((u) => u.id === authUser.uid) ||
      data.users.find((u) => u.email === authUser.email));

  const logout = () => {
    void (async () => {
      if (!(await confirmDialog({ title: "Keluar dari sistem?", confirmLabel: "Keluar", tone: "danger" }))) return;
      signOut(auth).catch(() => {
        /* ignore */
      });
    })();
  };

  if (authLoading) {
    return (
      <div className="min-h-screen grid place-items-center bg-ink-950 text-slate-300">
        Memuat…
      </div>
    );
  }

  if (!authUser) {
    return <AdminLogin />;
  }

  if ((authUser.email ?? "").toLowerCase().endsWith("@murid.smpn0blitar.sch.id")) {
    return (
      <div className="min-h-screen grid place-items-center bg-ink-950 px-6 text-center text-slate-300">
        <div className="max-w-sm">
          <p className="text-sm font-semibold text-slate-100">Akun siswa tidak boleh membuka halaman pengelola.</p>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Gunakan Portal E-Ujian untuk akun siswa. Sesi di tab lain tidak diubah.
          </p>
          <button
            onClick={async () => {
              if (!(await confirmDialog({ title: "Keluar dari akun siswa ini?", confirmLabel: "Keluar", tone: "danger" }))) return;
              signOut(auth).catch(() => {
                /* ignore */
              });
            }}
            className="mt-4 rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-200 hover:bg-white/[0.05]"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  if (ready && !canSave) {
    return (
      <div className="min-h-screen grid place-items-center bg-ink-950 px-6 text-center text-slate-300">
        <div className="max-w-sm">
          <p className="text-sm font-semibold text-slate-100">Data sekolah gagal dibaca.</p>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Aplikasi mengunci penyimpanan agar data yang sudah ada tidak terhapus. Periksa koneksi atau izin
            Firestore, lalu muat ulang halaman.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 rounded-xl bg-gold-500 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-gold-400"
          >
            Muat ulang
          </button>
        </div>
      </div>
    );
  }

  if (!appUser) {
    return (
      <div className="min-h-screen grid place-items-center bg-ink-950 text-slate-300">
        Memuat profil…
      </div>
    );
  }

  return (
    <AdminAuthProvider user={appUser} logout={logout}>
      <App />
    </AdminAuthProvider>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <StoreProvider>
      <AdminGate />
      <DialogHost />
    </StoreProvider>
  </React.StrictMode>,
);
