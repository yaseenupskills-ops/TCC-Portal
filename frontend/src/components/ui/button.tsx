"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Slot } from "@radix-ui/react-slot";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "gold"
  | "violet"
  | "mint";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  asChild?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-fg border-2 border-primary border-b-[3px] border-b-[var(--primary-bottom)] hover:bg-primary-hover active:translate-y-[2px] active:border-b-2",
  secondary:
    "bg-surface-1 text-text-primary border-2 border-border-stone border-b-[3px] border-b-border-stone-strong hover:bg-surface-2 active:translate-y-[2px] active:border-b-2",
  ghost:
    "bg-transparent text-text-secondary border-2 border-transparent hover:bg-surface-2 hover:text-text-primary active:translate-y-[1px]",
  danger:
    "bg-danger-btn-bg text-primary-fg border-2 border-danger-btn-bg border-b-[3px] border-b-[#8b1e16] hover:bg-danger-btn-hover active:translate-y-[2px] active:border-b-2",
  gold:
    "bg-gold text-gold-fg border-2 border-gold border-b-[3px] border-b-gold-deep hover:brightness-95 active:translate-y-[2px] active:border-b-2",
  violet:
    "bg-violet-solid text-white border-2 border-violet-solid border-b-[3px] border-b-[var(--violet-bottom)] hover:brightness-105 active:translate-y-[2px] active:border-b-2",
  mint:
    "bg-mint text-[#1B1530] border-2 border-mint border-b-[3px] border-b-mint-deep hover:brightness-95 active:translate-y-[2px] active:border-b-2",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3.5 text-xs rounded-[12px] gap-1.5",
  md: "min-h-11 px-4 text-sm rounded-[14px] gap-2",
  lg: "min-h-12 px-5 text-sm rounded-[14px] gap-2 font-bold",
  icon: "h-11 w-11 p-0 rounded-[14px] shrink-0",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      asChild = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : "button";
    const isDisabled = disabled || loading;

    if (asChild) {
      return (
        <Comp
          ref={ref}
          className={cn(
            "inline-flex items-center justify-center font-heading font-semibold whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-bg-app disabled:pointer-events-none disabled:opacity-50",
            variantClasses[variant],
            sizeClasses[size],
            className,
          )}
          {...props}
        >
          {children}
        </Comp>
      );
    }

    return (
      <Comp
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(
          "inline-flex items-center justify-center font-heading font-semibold whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-bg-app disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0",
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {children}
      </Comp>
    );
  },
);

Button.displayName = "Button";
