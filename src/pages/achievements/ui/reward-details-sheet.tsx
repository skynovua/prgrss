import { Check, ChevronRight, LockKeyhole, Target } from "lucide-react";

import { cn } from "@/shared/lib";
import {
  Badge,
  Button,
  SheetClose,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui";

import {
  type AchievementTrack,
  formatMetric,
  getBestTier,
  getGoalDescription,
  getNextTier,
  getProgressPercent,
  getUnseenRewards,
  isEarned,
  TIER_LABELS,
} from "../model/achievement-tracks";
import { InteractiveReward } from "./interactive-reward";
import { ProgressTrack, TierStars } from "./reward-emblem";
import { TIER_TONES } from "./tier-tones";

const metricFormatter = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 1 });
const unlockedDateFormatter = new Intl.DateTimeFormat("uk-UA", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function RewardDetails({
  track,
  remainingNew,
  onNext,
}: {
  track: AchievementTrack;
  remainingNew: number;
  onNext: () => void;
}) {
  const best = getBestTier(track);
  const next = getNextTier(track);
  const unseen = getUnseenRewards(track);
  const hasNew = unseen.length > 0;
  const highlighted = hasNew ? unseen[unseen.length - 1] : (best ?? next);

  return (
    <>
      <SheetHeader className="items-center gap-3 overflow-hidden px-5 pt-8 text-center">
        <InteractiveReward
          family={track.key}
          tier={hasNew ? highlighted?.tier : best?.tier}
          isNew={hasNew}
        />
        {highlighted && (
          <Badge variant={hasNew ? "default" : "secondary"}>
            {hasNew ? "Нова нагорода · " : ""}
            {TIER_LABELS[highlighted.tier]}
          </Badge>
        )}
        <SheetTitle className="text-xl font-semibold">{track.title}</SheetTitle>
        <SheetDescription className="max-w-xs leading-6">
          {hasNew
            ? "Ще один рівень здобуто. Твоя нагорода вже у колекції."
            : "Кожен рівень — новий крок. Здобуті нагороди залишаються з тобою."}
        </SheetDescription>
        {unseen.length > 1 && (
          <p className="text-muted-foreground text-xs">
            Нових рівнів у цьому значку: {unseen.length}
          </p>
        )}
        <TierStars track={track} />
      </SheetHeader>
      <div className="flex flex-col gap-4 px-5">
        <h2 className="text-sm font-semibold">Шлях нагороди</h2>
        <ol className="flex flex-col">
          {track.tiers.map((achievement, index) => {
            const earned = isEarned(achievement);
            const isNext = achievement.id === next?.id;
            return (
              <li key={achievement.id} className="relative flex gap-3 pb-5 last:pb-0">
                {index < track.tiers.length - 1 && (
                  <span
                    className="bg-border absolute top-10 bottom-0 left-5 w-px"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={cn(
                    "relative flex size-10 shrink-0 items-center justify-center rounded-full border",
                    earned
                      ? TIER_TONES[achievement.tier]
                      : isNext
                        ? "bg-accent text-accent-foreground border-border"
                        : "bg-background text-muted-foreground"
                  )}
                  aria-hidden="true"
                >
                  {earned ? (
                    <Check className="size-4" />
                  ) : isNext ? (
                    <Target className="size-4" />
                  ) : (
                    <LockKeyhole className="size-4" />
                  )}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{TIER_LABELS[achievement.tier]}</span>
                    <span
                      className={cn(
                        "text-xs",
                        earned || isNext ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {earned ? "Здобуто" : isNext ? "Наступна ціль" : "Попереду"}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-sm leading-5">
                    {getGoalDescription(achievement)}
                  </p>
                  {earned ? (
                    achievement.unlockedAt && (
                      <p className="text-muted-foreground text-xs">
                        Здобуто {unlockedDateFormatter.format(new Date(achievement.unlockedAt))}
                      </p>
                    )
                  ) : (
                    <>
                      <ProgressTrack
                        value={getProgressPercent(achievement)}
                        label={`Прогрес: ${TIER_LABELS[achievement.tier]}`}
                      />
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {metricFormatter.format(achievement.current)} /{" "}
                        {formatMetric(track.key, achievement.target)}
                      </p>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        {track.key === "1rm" && (
          <p className="text-muted-foreground border-t pt-4 text-xs leading-5">
            1ПМ — розрахункова вага одного повторення за твоїми записаними підходами. Виконувати
            максимальну спробу для цієї нагороди не потрібно.
          </p>
        )}
        {track.key === "streak" && (
          <p className="text-muted-foreground border-t pt-4 text-xs leading-5">
            Серія рахується за тижнями з тренуваннями поспіль. Перерва змінює поточний прогрес, але
            зберігає здобуті нагороди.
          </p>
        )}
      </div>
      <SheetFooter className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        {remainingNew > 0 ? (
          <>
            <Button className="w-full justify-between" onClick={onNext}>
              Наступна нова нагорода · {remainingNew}
              <ChevronRight data-icon="inline-end" />
            </Button>
            <SheetClose render={<Button variant="ghost" className="w-full" />}>Закрити</SheetClose>
          </>
        ) : (
          <SheetClose render={<Button className="w-full" />}>
            {hasNew ? "Чудово!" : "Зрозуміло"}
          </SheetClose>
        )}
      </SheetFooter>
    </>
  );
}
