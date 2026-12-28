"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      toastOptions={{
        style: {
          background: "var(--surface-2)",
          color: "var(--text-primary)",
          border: "1px solid var(--border-stone-strong)",
          boxShadow: "var(--shadow-stone-lg)",
          borderRadius: "12px",
        },
        className: "font-sans text-sm",
      }}
    />
  );
}
