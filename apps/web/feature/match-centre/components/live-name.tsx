"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Displays a live player name and gives it a short highlight when it changes.
 */
export function LiveName({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const [justChanged, setJustChanged] = useState(false);
  const previous = useRef(value);

  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    setJustChanged(true);
    const timer = window.setTimeout(() => setJustChanged(false), 1400);
    return () => window.clearTimeout(timer);
  }, [value]);

  return (
    <span
      className={cn(
        "inline-block max-w-full truncate align-bottom transition-colors duration-500 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-300",
        justChanged && "text-sky-600 dark:text-sky-400",
        className,
      )}
      key={value}
      title={value}
    >
      {value}
    </span>
  );
}
