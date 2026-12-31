import Image from "next/image";
import { cn } from "@/lib/utils";

const ALT_TEXT = "Tamil Computing Club (தமிழ் கணினி மன்றம்) logo";

export interface BrandLogoProps {
  /** Square diameter in pixels (enforced minimum: 32px). */
  size?: number;
  /**
   * "auto" swaps light/dark logos purely via CSS `[data-theme="dark"]`
   * (zero flash, zero hydration mismatch). Use "light" on coloured panels.
   */
  variant?: "auto" | "light" | "dark";
  /** Pass true only on above-the-fold auth screens. */
  priority?: boolean;
  className?: string;
}

export function BrandLogo({
  size = 40,
  variant = "auto",
  priority = false,
  className,
}: BrandLogoProps) {
  const safeSize = Math.max(size, 32);

  if (variant === "light") {
    return (
      <Image
        src="/brand/tcc-logo-light.webp"
        alt={ALT_TEXT}
        width={safeSize}
        height={safeSize}
        priority={priority}
        className={cn(
          "aspect-square shrink-0 rounded-full object-cover",
          className,
        )}
        style={{ width: safeSize, height: safeSize }}
      />
    );
  }

  if (variant === "dark") {
    return (
      <Image
        src="/brand/tcc-logo-dark.webp"
        alt={ALT_TEXT}
        width={safeSize}
        height={safeSize}
        priority={priority}
        className={cn(
          "aspect-square shrink-0 rounded-full object-cover",
          className,
        )}
        style={{ width: safeSize, height: safeSize }}
      />
    );
  }

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full",
        className,
      )}
      style={{ width: safeSize, height: safeSize }}
    >
      <Image
        src="/brand/tcc-logo-light.webp"
        alt={ALT_TEXT}
        width={safeSize}
        height={safeSize}
        priority={priority}
        className="tcc-logo-light aspect-square h-full w-full rounded-full object-cover"
      />
      <Image
        src="/brand/tcc-logo-dark.webp"
        alt={ALT_TEXT}
        width={safeSize}
        height={safeSize}
        priority={priority}
        className="tcc-logo-dark aspect-square h-full w-full rounded-full object-cover"
      />
    </span>
  );
}
