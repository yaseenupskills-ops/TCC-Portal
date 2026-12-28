"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      toastOptions={{
        style: {
          background: "var(--surface-1)",
          color: "var(--text-primary)",
          border: "2px solid var(--border-stone-strong)",
          boxShadow: "var(--shadow-stone-lg)",
          borderRadius: "16px",
        },
        className: "font-sans text-sm",
      }}
    />
  );
}
