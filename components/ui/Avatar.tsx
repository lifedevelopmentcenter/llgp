"use client";
import React, { useState } from "react";
import { cn, getInitials } from "@/lib/utils";

interface AvatarProps {
  name: string;
  photoURL?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const sizes = {
  xs: "w-6 h-6 text-xs",
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-12 h-12 text-base",
  xl: "w-16 h-16 text-xl",
};

// Warm, on-brand initials colours (burgundy, gold, charcoal, olive, clay, slate-teal)
const bgColors = [
  "bg-[#8b2635]",
  "bg-[#a6303f]",
  "bg-[#5f1a24]",
  "bg-[#b0872f]",
  "bg-[#2a2a2d]",
  "bg-[#6b6b3a]",
  "bg-[#9a5a3c]",
  "bg-[#3f5f5b]",
];

function getColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
  return bgColors[hash % bgColors.length];
}

export function Avatar({ name, photoURL, size = "md", className }: AvatarProps) {
  const [imgError, setImgError] = useState(false);
  const safeName = name || "?";

  if (photoURL && !imgError) {
    return (
      <img
        src={photoURL}
        alt={safeName}
        className={cn("rounded-full object-cover flex-shrink-0", sizes[size], className)}
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <div
      className={cn(
        "rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0",
        sizes[size],
        getColor(safeName),
        className
      )}
    >
      {getInitials(safeName)}
    </div>
  );
}
