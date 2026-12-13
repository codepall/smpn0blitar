import React from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import Home from "./Home";
import { DialogHost } from "../lib/dialog";

createRoot(document.getElementById("publik-root")!).render(
  <React.StrictMode>
    <Home />
    <DialogHost />
  </React.StrictMode>,
);
