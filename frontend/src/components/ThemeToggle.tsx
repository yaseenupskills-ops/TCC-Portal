"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export type ThemePreference = "system" | "light" | "dark";

const STORAGE_KEY = "tcc-theme";

const OPTIONS: readonly {
  value: ThemePreference;
  label: string;
  icon: typeof Monitor;
}[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

function resolveTheme(pref: ThemePreference): "light" | "dark" {
  if (pref === "light" || pref === "dark") return pref;
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}

function applyTheme(pref: ThemePreference) {
  document.documentElement.setAttribute("data-theme", resolveTheme(pref));
}

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggle({ compact = false, className }: ThemeToggleProps) {
  const [preference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") {
        // Hydrate persisted theme preference after mount without SSR mismatch.
        queueMicrotask(() => setPreference(saved));
        applyTheme(saved);
      } else {
        applyTheme("system");
      }
    } catch {
      applyTheme("system");
    }
  }, []);

  useEffect(() => {
    if (preference !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const listener = () => applyTheme("system");
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [preference]);

  function selectPreference(next: ThemePreference) {
    setPreference(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
    applyTheme(next);
  }

  if (compact) {
    const order: ThemePreference[] = ["system", "light", "dark"];
    const nextPref = order[(order.indexOf(preference) + 1) % order.length];
    const CurrentIcon =
      OPTIONS.find((opt) => opt.value === preference)?.icon ?? Monitor;
    const currentLabel =
      OPTIONS.find((opt) => opt.value === preference)?.label ?? "System";

    return (
      <button
        type="button"
        onClick={() => selectPreference(nextPref)}
        title={`Theme: ${currentLabel} (click to switch)`}
        aria-label={`Theme: ${currentLabel}. Switch theme`}
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-stone bg-surface-2 text-text-secondary transition-colors duration-150 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold",
          className,
        )}
      >
        <CurrentIcon className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className={cn(
        "grid grid-cols-3 gap-1 rounded-xl border border-border-stone bg-surface-1 p-1",
        className,
      )}
    >
      {OPTIONS.map((option) => {
        const Icon = option.icon;
        const active = preference === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => selectPreference(option.value)}
            className={cn(
              "inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold",
              active
                ? "bg-surface-3 text-text-primary border border-border-stone-strong"
                : "text-text-muted hover:text-text-primary border border-transparent",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
