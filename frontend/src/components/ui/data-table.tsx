import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  hideOnMobileLabel?: boolean;
  cell: (row: T, index: number) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  rows: T[];
  columns: DataTableColumn<T>[];
  getRowKey: (row: T) => string;
  caption?: string;
  rowClassName?: (row: T) => string | undefined;
  emptyState?: ReactNode;
}

/**
 * Semantic table on md+ screens that renders cleanly as stacked stone cards below md.
 */
export function DataTable<T>({
  rows,
  columns,
  getRowKey,
  caption,
  rowClassName,
  emptyState,
}: DataTableProps<T>) {
  if (rows.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border-stone bg-surface-1 shadow-[var(--shadow-stone-md)]">
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="border-b border-border-stone bg-surface-2/80 text-xs uppercase tracking-wider text-text-muted">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "px-4 py-3 font-medium whitespace-nowrap",
                    column.align === "right" && "text-right",
                    column.className,
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-stone">
            {rows.map((row, index) => (
              <tr
                key={getRowKey(row)}
                className={cn(
                  "transition-colors duration-150 hover:bg-surface-2/60",
                  rowClassName?.(row),
                )}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-4 py-3.5 align-middle",
                      column.align === "right" && "text-right",
                      column.className,
                    )}
                  >
                    {column.cell(row, index)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked cards */}
      <ul className="divide-y divide-border-stone md:hidden" aria-label={caption}>
        {rows.map((row, index) => (
          <li
            key={getRowKey(row)}
            className={cn("space-y-2.5 p-4", rowClassName?.(row))}
          >
            {columns.map((column) => (
              <div
                key={column.key}
                className="flex items-start justify-between gap-3 text-sm"
              >
                {!column.hideOnMobileLabel && (
                  <span className="shrink-0 text-xs font-medium uppercase tracking-wider text-text-muted">
                    {column.header}
                  </span>
                )}
                <div
                  className={cn(
                    "min-w-0",
                    !column.hideOnMobileLabel && "text-right",
                  )}
                >
                  {column.cell(row, index)}
                </div>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}
