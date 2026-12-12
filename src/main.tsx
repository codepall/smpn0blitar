import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { StoreProvider, useStore } from "./store";
import { AdminAuthProvider } from "./auth";
import AdminLogin from "./components/AdminLogin";
import { ADMIN_SESSION_KEY } from "./auth";
import "./index.css";

function AdminGate() {
  const { data } = useStore();
  const [sessionUserId, setSessionUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ADMIN_SESSION_KEY);
    } catch {
      return null;
    }
  });

  const user = data.users.find((u) => u.id === sessionUserId && u.status === "Aktif");

  const login = (userId: string) => setSessionUserId(userId);
  const logout = () => {
    try {
      localStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      /* ignore */
    }
    setSessionUserId(null);
  };

  if (!user) {
    return <AdminLogin onLogin={login} />;
  }

  return (
    <AdminAuthProvider user={user} logout={logout}>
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
