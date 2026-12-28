import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Illustration,
  type IllustrationName,
} from "@/components/ui/illustrations";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: LucideIcon;
  illustration?: IllustrationName;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  illustration,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[20px] border-2 border-border-stone bg-surface-1 px-6 py-9 text-center",
        className,
      )}
    >
      {illustration ? (
        <Illustration name={illustration} className="h-28 w-32" />
      ) : Icon ? (
        <div
          className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-border-stone bg-surface-2 text-primary-text"
          aria-hidden="true"
        >
          <Icon className="h-5 w-5" />
        </div>
      ) : null}
      <h3 className="mt-3 font-heading text-base font-bold text-text-primary">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-sm text-text-secondary">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
