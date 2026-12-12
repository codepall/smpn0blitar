import React from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import Portal from "./Portal";

createRoot(document.getElementById("eujian-root")!).render(
  <React.StrictMode>
    <Portal />
  </React.StrictMode>,
);
