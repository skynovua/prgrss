import type { ReactNode } from "react";

// Геометричні символи створені спеціально для колекції PRGRSS.
const SYMBOLS: Record<string, ReactNode> = {
  workouts: (
    <>
      <path d="M7 29h7l5-14 7 21 5-14h6" />
      <circle cx="7" cy="29" r="2" fill="currentColor" stroke="none" />
      <circle cx="37" cy="22" r="2" fill="currentColor" stroke="none" />
    </>
  ),
  streak: (
    <>
      <path d="M24 5c1 8-7 10-7 17 0 3 2 5 4 6-1-5 3-7 5-10 0 5 5 7 5 13a9 9 0 0 1-18 0C13 21 19 16 24 5Z" />
      <path d="M22 38c-3-3-1-6 2-9 0 3 3 4 3 7" />
    </>
  ),
  volume: (
    <>
      <path d="M4 22h40M10 15v14M15 11v22M29 11v22M34 15v14" />
      <path d="M19 18h6v8h-6z" fill="currentColor" stroke="none" />
    </>
  ),
  sets: (
    <>
      <path d="m24 7 16 8-16 8-16-8 16-8ZM8 23l16 8 16-8M8 31l16 8 16-8" />
    </>
  ),
  exercises: (
    <>
      <path d="M24 5v38M5 24h38M10.5 10.5l27 27M37.5 10.5l-27 27" />
      <circle cx="24" cy="24" r="7" fill="currentColor" stroke="none" />
    </>
  ),
  "1rm": (
    <>
      <path d="m5 36 12-16 6 7L32 9l11 27H5Z" />
      <path d="m26 21 6-5 4 5" />
      <circle cx="32" cy="6" r="2" fill="currentColor" stroke="none" />
    </>
  ),
  reps: (
    <>
      <path d="M36 17a14 14 0 0 0-24-2l-3 4M12 31a14 14 0 0 0 24 2l3-4" />
      <path d="M8 11v8h8M40 37v-8h-8" />
      <circle cx="24" cy="24" r="4" fill="currentColor" stroke="none" />
    </>
  ),
  duration: (
    <>
      <circle cx="24" cy="25" r="15" />
      <path d="M24 15v10l7 4M19 5h10M24 5v5" />
      <circle cx="24" cy="25" r="2" fill="currentColor" stroke="none" />
    </>
  ),
  balance: (
    <>
      <path d="M24 5 39 14v19L24 42 9 33V14L24 5ZM9 14l15 10 15-10M24 24v18" />
      <circle cx="24" cy="24" r="3" fill="currentColor" stroke="none" />
    </>
  ),
};

export function RewardSymbol({ family, className }: { family: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {SYMBOLS[family] ?? SYMBOLS.workouts}
    </svg>
  );
}
