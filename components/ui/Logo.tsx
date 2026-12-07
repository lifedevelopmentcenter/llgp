import React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  /** "light" = for dark backgrounds (white wordmark), "dark" = for light backgrounds */
  variant?: "light" | "dark";
  className?: string;
  iconOnly?: boolean;
}

const marks = { sm: 30, md: 36, lg: 46 };

/** Leading Lights mark + wordmark, matching leadinglightsnetwork's marketing site. */
export function Logo({ size = "md", variant = "dark", className, iconOnly }: LogoProps) {
  const m = marks[size];
  const mark = (
    <Image
      src="/brand/logo-mark.png"
      alt={iconOnly ? "Leading Lights" : ""}
      width={m}
      height={m}
      className="rounded-[5px] shrink-0"
      style={{ width: m, height: m }}
      priority
    />
  );
  if (iconOnly) return <div className={cn("flex-shrink-0", className)}>{mark}</div>;

  return (
    <div className={cn("flex items-center gap-2.5 flex-shrink-0", className)} aria-label="Leading Lights Global Network">
      {mark}
      <span className="flex flex-col leading-none whitespace-nowrap">
        <span
          className={cn(
            "font-bold tracking-tight",
            size === "lg" ? "text-xl" : size === "md" ? "text-[17px]" : "text-[15px]",
            variant === "light" ? "text-white" : "text-slate-900"
          )}
        >
          Leading Lights
        </span>
        <span
          className={cn(
            "mt-1 font-semibold uppercase tracking-[0.2em]",
            size === "lg" ? "text-[10px]" : "text-[8.5px]",
            variant === "light" ? "text-gold-400" : "text-gold-600"
          )}
        >
          Global Network
        </span>
      </span>
    </div>
  );
}
