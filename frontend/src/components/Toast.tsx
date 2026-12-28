"use client";

import { useEffect } from "react";

export type ToastTone = "success" | "error" | "info";

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 5000);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const toneClasses =
    toast.tone === "success"
      ? "border-success-border bg-surface-2 text-success-text"
      : toast.tone === "error"
        ? "border-danger-border bg-surface-2 text-danger-text"
        : "border-gold-border bg-surface-2 text-gold-text";

  return (
    <div
      role={toast.tone === "error" ? "alert" : "status"}
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md sm:inset-x-auto sm:right-6 sm:bottom-6"
    >
      <div
        className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-2xl shadow-black/50 ${toneClasses}`}
      >
        <p className="min-w-0 flex-1 break-words leading-snug">
          {toast.message}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="shrink-0 rounded-md px-1.5 py-0.5 text-xs text-stone-muted transition hover:bg-stone-bg hover:text-stone-text"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
