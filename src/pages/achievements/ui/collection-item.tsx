import { ArrowRight, Check, Target } from "lucide-react";

import { cn } from "@/shared/lib";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui";

import {
  type AchievementTrack,
  formatMetric,
  getBestTier,
  getGoalDescription,
  getNextTier,
  getProgressPercent,
  getRemainingLabel,
  getUnseenRewards,
  TIER_LABELS,
} from "../model/achievement-tracks";
import { ProgressTrack, RewardEmblem, TierStars } from "./reward-emblem";

const metricFormatter = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 1 });

export function NextReward({ track, onSelect }: { track: AchievementTrack; onSelect: () => void }) {
  const next = getNextTier(track);
  if (!next) return null;
  const percent = getProgressPercent(next);
  return (
    <Card className="gap-4 py-5">
      <CardHeader className="gap-4 px-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-primary flex items-center gap-2 text-xs font-medium">
            <Target className="size-3.5" />
            Наступна нагорода
          </p>
          <Badge variant="secondary">{TIER_LABELS[next.tier]}</Badge>
        </div>
        <div className="flex items-center gap-4">
          <RewardEmblem family={track.key} tier={next.tier} />
          <div className="flex min-w-0 flex-col gap-1.5">
            <CardTitle>{track.title}</CardTitle>
            <CardDescription>{getGoalDescription(next)}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 px-5">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium">{getRemainingLabel(next)}</span>
          <span className="text-muted-foreground text-xs tabular-nums">{percent}%</span>
        </div>
        <ProgressTrack value={percent} label={`Прогрес до нагороди «${track.title}»`} />
        <p className="text-muted-foreground text-xs">
          {metricFormatter.format(next.current)} / {formatMetric(track.key, next.target)}
        </p>
      </CardContent>
      <CardFooter className="px-5">
        <Button variant="outline" className="w-full justify-between" onClick={onSelect}>
          Деталі цілі
          <ArrowRight data-icon="inline-end" />
        </Button>
      </CardFooter>
    </Card>
  );
}

export function CollectionItem({
  track,
  onSelect,
}: {
  track: AchievementTrack;
  onSelect: () => void;
}) {
  const best = getBestTier(track);
  const next = getNextTier(track);
  const hasNew = getUnseenRewards(track).length > 0;
  return (
    <Button
      variant="outline"
      className={cn(
        "h-auto min-w-0 flex-col items-stretch gap-3 p-4 whitespace-normal transition-[background-color,border-color,transform] duration-200 motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none",
        hasNew && "border-primary/60 bg-accent/40"
      )}
      onClick={onSelect}
      aria-label={`${track.title}. ${best ? TIER_LABELS[best.tier] : "Ще не здобуто"}${hasNew ? ". Нова нагорода" : ""}. ${next ? `${metricFormatter.format(next.current)} із ${formatMetric(track.key, next.target)}` : "Усі рівні здобуто"}`}
    >
      <span className="flex min-h-5 items-center justify-between gap-2">
        <TierStars track={track} />
        {hasNew && <Badge>Нова</Badge>}
      </span>
      <span className="flex justify-center py-3">
        <RewardEmblem family={track.key} tier={best?.tier} />
      </span>
      <span className="flex flex-1 flex-col gap-1 text-center">
        <span className="text-sm font-semibold">{track.title}</span>
        <span className="text-muted-foreground text-xs">
          {best ? TIER_LABELS[best.tier] : "Ще попереду"}
        </span>
      </span>
      {next ? (
        <span className="flex flex-col gap-2 text-left">
          <ProgressTrack value={getProgressPercent(next)} label={`Прогрес «${track.title}»`} />
          <span className="text-muted-foreground text-xs leading-5 tabular-nums">
            {metricFormatter.format(next.current)} / {formatMetric(track.key, next.target)}
          </span>
        </span>
      ) : (
        <span className="text-foreground flex items-center justify-center gap-1.5 py-1 text-xs">
          <Check />
          Усі рівні здобуто
        </span>
      )}
    </Button>
  );
}
