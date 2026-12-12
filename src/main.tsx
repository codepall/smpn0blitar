import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { StoreProvider, useStore } from "./store";
import { AdminAuthProvider } from "./auth";
import AdminLogin from "./components/AdminLogin";
import { auth } from "./firebase";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import "./index.css";

function AdminGate() {
  const { data, save } = useStore();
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
    if (!authUser) return;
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
  }, [authUser, data.users, save]);

  const appUser =
    authUser &&
    (data.users.find((u) => u.id === authUser.uid) ||
      data.users.find((u) => u.email === authUser.email));

  const logout = () => {
    signOut(auth).catch(() => {
      /* ignore */ 
    });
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
    </StoreProvider>
  </React.StrictMode>,
);
