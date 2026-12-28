import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  accentColor?: string;
  elevation?: 1 | 2;
  hoverLift?: boolean;
}

export function Card({
  className,
  accentColor,
  elevation = 1,
  hoverLift = false,
  style,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[20px] border-2 border-border-stone bg-surface-1 transition-transform duration-200",
        elevation === 2
          ? "shadow-[var(--shadow-stone-md)]"
          : "shadow-[var(--shadow-stone-sm)]",
        hoverLift && "hover:-translate-y-0.5 hover:border-border-stone-strong",
        className,
      )}
      style={style}
      {...props}
    >
      {accentColor && (
        <div
          className="h-1.5 w-full"
          style={{ backgroundColor: accentColor }}
          aria-hidden="true"
        />
      )}
      {children}
    </div>
  );
}

export function CardHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col gap-1 p-5 pb-3 sm:p-6 sm:pb-4", className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn(
        "font-heading text-lg font-bold tracking-tight text-text-primary",
        className,
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-sm text-text-secondary leading-relaxed", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5 pt-0 sm:p-6 sm:pt-0", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 border-t-2 border-border-stone px-5 py-3.5 sm:px-6",
        className,
      )}
      {...props}
    />
  );
}
