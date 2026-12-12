import React from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import Home from "./Home";

createRoot(document.getElementById("publik-root")!).render(
  <React.StrictMode>
    <Home />
  </React.StrictMode>,
);
