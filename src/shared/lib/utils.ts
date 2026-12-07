import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

import { toDateKey } from "./calendar";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Конвертує ISO/UTC рядок в локальну дату "YYYY-MM-DD" */
export function toLocalDateKey(isoString: string): string {
  return toDateKey(new Date(isoString));
}

export type Platform = "ios" | "android" | "desktop" | "unknown";

export function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  ) {
    return "ios";
  }
  if (/Android/.test(ua)) return "android";
  if (/Windows|Macintosh|Linux/.test(ua) && !/Mobile/.test(ua)) return "desktop";
  return "unknown";
}

export function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}
