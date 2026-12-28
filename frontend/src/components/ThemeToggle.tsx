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
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

function resolveTheme(pref: ThemePreference): "light" | "dark" {
  if (pref === "light" || pref === "dark") return pref;
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(pref: ThemePreference) {
  document.documentElement.setAttribute("data-theme", resolveTheme(pref));
}

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggle({ compact = false, className }: ThemeToggleProps) {
  const [preference, setPreference] = useState<ThemePreference>("light");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") {
        queueMicrotask(() => setPreference(saved));
        applyTheme(saved);
      } else {
        applyTheme("light");
      }
    } catch {
      applyTheme("light");
    }
  }, []);

  useEffect(() => {
    if (preference !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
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
    const order: ThemePreference[] = ["light", "dark", "system"];
    const nextPref = order[(order.indexOf(preference) + 1) % order.length];
    const CurrentIcon =
      OPTIONS.find((opt) => opt.value === preference)?.icon ?? Sun;
    const currentLabel =
      OPTIONS.find((opt) => opt.value === preference)?.label ?? "Light";

    return (
      <button
        type="button"
        onClick={() => selectPreference(nextPref)}
        title={`Theme: ${currentLabel} (click to switch)`}
        aria-label={`Theme: ${currentLabel}. Switch theme`}
        className={cn(
          "inline-flex h-10 w-10 items-center justify-center rounded-[14px] border-2 border-border-stone bg-surface-1 text-text-primary transition hover:border-border-stone-strong active:translate-y-[1px]",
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
        "grid grid-cols-3 gap-1 rounded-[14px] border-2 border-border-stone bg-surface-2 p-1",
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
              "inline-flex min-h-8 items-center justify-center gap-1 rounded-full px-2 text-xs font-semibold transition-all duration-150",
              active
                ? "bg-surface-1 text-text-primary border border-border-stone-strong shadow-[var(--shadow-stone-sm)]"
                : "text-text-secondary hover:text-text-primary border border-transparent",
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
