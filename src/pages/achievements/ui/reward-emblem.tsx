import { Star } from "lucide-react";

import type { Achievement } from "@/entities/achievement";
import { cn } from "@/shared/lib";

import {
  type AchievementTrack,
  isEarned,
  TIER_LABELS,
  TIER_ORDER,
} from "../model/achievement-tracks";
import { RewardSymbol } from "./reward-symbol";
import { TIER_TONES } from "./tier-tones";

export function RewardEmblem({
  family,
  tier,
  size = "default",
  celebrate = false,
}: {
  family: string;
  tier?: Achievement["tier"];
  size?: "default" | "large";
  celebrate?: boolean;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border shadow-sm",
        size === "large" ? "size-32" : "size-16",
        tier
          ? cn(TIER_TONES[tier], "border-current/20")
          : "bg-muted text-muted-foreground border-border border-dashed",
        celebrate &&
          "motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-75 motion-safe:spin-in-6 motion-safe:duration-700"
      )}
      aria-hidden="true"
    >
      <span className="absolute inset-0 bg-linear-to-br from-white/45 via-transparent to-black/10" />
      <span className="absolute inset-[5%] rounded-full border border-current/25" />
      <span className="absolute inset-[11%] rounded-full border border-white/30 bg-linear-to-br from-white/20 to-black/10 shadow-inner" />
      <span className="absolute inset-[17%] rounded-full border border-current/15" />
      <RewardSymbol
        family={family}
        className={cn("relative", size === "large" ? "size-14" : "size-7")}
      />
      {tier && (
        <span className={cn("absolute bottom-[16%] flex gap-0.5", size === "large" && "gap-1")}>
          {Array.from({ length: tier === "gold" ? 3 : tier === "silver" ? 2 : 1 }, (_, index) => (
            <span
              key={index}
              className={cn("size-1 rounded-full bg-current", size === "large" && "size-1.5")}
            />
          ))}
        </span>
      )}
    </span>
  );
}

export function ProgressTrack({ value, label }: { value: number; label: string }) {
  return (
    <span
      className="bg-muted block h-1.5 overflow-hidden rounded-full"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
    >
      <span
        className="bg-primary block h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
        style={{ width: `${value}%` }}
      />
    </span>
  );
}

export function CollectionRing({ value }: { value: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  return (
    <span
      className="relative flex size-16 shrink-0 items-center justify-center"
      role="img"
      aria-label={`Зібрано ${value}% колекції`}
    >
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r={radius} fill="none" strokeWidth="6" className="stroke-muted" />
        {value > 0 && (
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - value / 100)}
            className="stroke-primary transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
          />
        )}
      </svg>
      <span className="text-sm font-medium tabular-nums" aria-hidden="true">
        {value}%
      </span>
    </span>
  );
}

export function TierCounts({ counts }: { counts: Record<Achievement["tier"], number> }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Здобуті рівні">
      {TIER_ORDER.map((tier, index) => (
        <li
          key={tier}
          className="bg-muted/60 flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-xs"
        >
          <span
            className={cn(
              "flex size-6 items-center justify-center gap-0.5 rounded-full border border-current/20",
              TIER_TONES[tier]
            )}
            aria-hidden="true"
          >
            {Array.from({ length: index + 1 }, (_, dot) => (
              <span key={dot} className="size-1 rounded-full bg-current" />
            ))}
          </span>
          <span className="text-muted-foreground">{TIER_LABELS[tier]}</span>
          <span className="font-medium tabular-nums">{counts[tier]}</span>
        </li>
      ))}
    </ul>
  );
}

export function TierStars({ track }: { track: AchievementTrack }) {
  const earned = track.tiers.filter(isEarned).length;
  return (
    <span
      className="inline-flex gap-1"
      role="img"
      aria-label={`Здобуто рівнів: ${earned} із ${track.tiers.length}`}
    >
      {track.tiers.map((achievement) => (
        <Star
          key={achievement.id}
          aria-hidden="true"
          className={cn(
            "size-3.5",
            isEarned(achievement) ? "text-foreground fill-current" : "text-muted-foreground/40"
          )}
        />
      ))}
    </span>
  );
}
