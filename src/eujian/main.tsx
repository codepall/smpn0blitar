import React from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import Portal from "./Portal";
import { DialogHost } from "../lib/dialog";

createRoot(document.getElementById("eujian-root")!).render(
  <React.StrictMode>
    <Portal />
    <DialogHost />
  </React.StrictMode>,
);
