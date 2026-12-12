import React from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import ServiceApp from "./ServiceApp";

createRoot(document.getElementById("publik-root")!).render(
  <React.StrictMode>
    <ServiceApp service="perpustakaan" />
  </React.StrictMode>,
);
