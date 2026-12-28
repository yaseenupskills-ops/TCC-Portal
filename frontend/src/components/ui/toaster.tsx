"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      toastOptions={{
        style: {
          background: "#241e17",
          color: "#f3ece1",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          boxShadow:
            "0 12px 28px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.04)",
          borderRadius: "12px",
        },
        className: "font-sans text-sm",
      }}
    />
  );
}
