import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Award,
  Check,
  ChevronRight,
  LockKeyhole,
  Sparkles,
  Star,
  Target,
  Trophy,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import type { Achievement } from "@/entities/achievement";
import { useAchievements, useMarkAchievementsSeen } from "@/entities/achievement";
import { cn } from "@/shared/lib";
import {
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  RefreshNotice,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  ToggleGroup,
  ToggleGroupItem,
} from "@/shared/ui";

import {
  type AchievementTrack,
  buildAchievementTracks,
  formatMetric,
  getBestTier,
  getClosestTrack,
  getGoalDescription,
  getNextTier,
  getProgressPercent,
  getRemainingLabel,
  getTierCounts,
  getUnseenRewards,
  isEarned,
  sortCollection,
  TIER_LABELS,
  TIER_ORDER,
} from "../model/achievement-tracks";
import { AchievementsHeader, AchievementsLoading } from "./achievements-loading";
import { RewardSymbol } from "./reward-symbol";

const TIER_TONES = {
  bronze: "achievement-tier-bronze",
  silver: "achievement-tier-silver",
  gold: "achievement-tier-gold",
};
type CollectionFilter = "all" | "progress" | "earned";

function RewardEmblem({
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

function ProgressTrack({ value, label }: { value: number; label: string }) {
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

function CollectionRing({ value }: { value: number }) {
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

function TierCounts({ counts }: { counts: Record<Achievement["tier"], number> }) {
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

function TierStars({ track }: { track: AchievementTrack }) {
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

function NextReward({ track, onSelect }: { track: AchievementTrack; onSelect: () => void }) {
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
          {next.current.toLocaleString("uk-UA", { maximumFractionDigits: 1 })} /{" "}
          {formatMetric(track.key, next.target)}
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

function CollectionItem({ track, onSelect }: { track: AchievementTrack; onSelect: () => void }) {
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
      aria-label={`${track.title}. ${best ? TIER_LABELS[best.tier] : "Ще не здобуто"}${hasNew ? ". Нова нагорода" : ""}. ${next ? `${next.current.toLocaleString("uk-UA")} із ${formatMetric(track.key, next.target)}` : "Усі рівні здобуто"}`}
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
            {next.current.toLocaleString("uk-UA", { maximumFractionDigits: 1 })} /{" "}
            {formatMetric(track.key, next.target)}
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

function InteractiveReward({
  family,
  tier,
  isNew,
}: {
  family: string;
  tier?: Achievement["tier"];
  isNew: boolean;
}) {
  const [replay, setReplay] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const pointer = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const artwork = (animate: boolean) => (
    <span className="relative flex size-44 items-center justify-center" aria-hidden="true">
      <span className="border-border absolute inset-1 rounded-full border border-dashed" />
      <span className="bg-muted/70 absolute inset-5 rounded-full" />
      {animate && (
        <>
          <Sparkles className="text-primary motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in motion-safe:fill-mode-both absolute top-3 right-4 size-5 motion-safe:delay-300 motion-safe:duration-500" />
          <Star className="text-primary motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in motion-safe:fill-mode-both absolute bottom-5 left-3 size-3 fill-current motion-safe:delay-500 motion-safe:duration-500" />
          <span className="bg-primary motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in motion-safe:fill-mode-both absolute top-8 left-5 size-1.5 rounded-full motion-safe:delay-200 motion-safe:duration-500" />
        </>
      )}
      <RewardEmblem family={family} tier={tier} size="large" celebrate={animate} />
    </span>
  );

  if (!tier) return artwork(false);

  return (
    <>
      <button
        type="button"
        className="focus-visible:ring-ring touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-4 motion-reduce:hidden"
        aria-label="Відтворити анімацію нагороди"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          pointer.current = { x: event.clientX, y: event.clientY, moved: false };
          suppressClick.current = false;
          setDragging(true);
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!pointer.current) return;
          const dx = event.clientX - pointer.current.x;
          const dy = event.clientY - pointer.current.y;
          if (Math.hypot(dx, dy) > 5) pointer.current.moved = true;
          setTilt({
            x: Math.max(-22, Math.min(22, -dy / 3)),
            y: Math.max(-22, Math.min(22, dx / 3)),
          });
        }}
        onPointerUp={() => {
          suppressClick.current = pointer.current?.moved ?? false;
          pointer.current = null;
          setDragging(false);
          setTilt({ x: 0, y: 0 });
        }}
        onPointerCancel={() => {
          pointer.current = null;
          setDragging(false);
          setTilt({ x: 0, y: 0 });
        }}
        onClick={(event) => {
          if (event.detail !== 0 && suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          suppressClick.current = false;
          setReplay((count) => count + 1);
        }}
      >
        <span
          className={cn("block", !dragging && "transition-transform duration-500 ease-out")}
          style={{ transform: `perspective(600px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
        >
          <span key={replay} className="block">
            {artwork(isNew || replay > 0)}
          </span>
        </span>
      </button>
      <span className="hidden motion-reduce:block">{artwork(false)}</span>
      <p className="text-muted-foreground text-xs motion-reduce:hidden">
        Перетягни, щоб повернути · натисни, щоб оживити
      </p>
    </>
  );
}

function RewardDetails({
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
                        Здобуто{" "}
                        {new Date(achievement.unlockedAt).toLocaleDateString("uk-UA", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </p>
                    )
                  ) : (
                    <>
                      <ProgressTrack
                        value={getProgressPercent(achievement)}
                        label={`Прогрес: ${TIER_LABELS[achievement.tier]}`}
                      />
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {achievement.current.toLocaleString("uk-UA", { maximumFractionDigits: 1 })}{" "}
                        / {formatMetric(track.key, achievement.target)}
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

export default function AchievementsPage() {
  const { data: achievements = [], isPending, isError, refetch } = useAchievements();
  const markSeen = useMarkAchievementsSeen();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<CollectionFilter>("all");
  const tracks = buildAchievementTracks(achievements);
  const selected = tracks.find((track) => track.key === selectedKey);
  const closest = getClosestTrack(tracks);
  const earned = achievements.filter(isEarned).length;
  const percent = achievements.length ? Math.round((earned / achievements.length) * 100) : 0;
  const unseenTracks = tracks.filter((track) => getUnseenRewards(track).length > 0);
  const unseenCount = unseenTracks.reduce(
    (count, track) => count + getUnseenRewards(track).length,
    0
  );
  const inProgress = tracks.filter((track) => getNextTier(track));
  const earnedTracks = tracks.filter((track) => getBestTier(track));
  const tierCounts = getTierCounts(achievements);
  const visibleTracks = sortCollection(
    filter === "progress" ? inProgress : filter === "earned" ? earnedTracks : tracks,
    filter === "progress"
  );
  const otherUnseen = unseenTracks.filter((track) => track.key !== selectedKey);
  const sheetRef = useRef<HTMLDivElement>(null);

  function markSelectedSeen() {
    const ids = selected ? getUnseenRewards(selected).map((achievement) => achievement.id) : [];
    if (ids.length)
      void markSeen(ids).catch(() => toast.error("Не вдалося позначити нагороду переглянутою"));
  }

  function closeDetails() {
    markSelectedSeen();
    setSelectedKey(null);
  }

  function openNextUnseen() {
    const next = otherUnseen[0];
    if (!next) return;
    markSelectedSeen();
    setSelectedKey(next.key);
    sheetRef.current?.scrollTo({ top: 0 });
  }

  if (isPending) return <AchievementsLoading onRetry={() => void refetch()} />;

  return (
    <Sheet
      open={Boolean(selected)}
      onOpenChange={(open) => {
        if (!open) closeDetails();
      }}
    >
      <div className="flex flex-1 flex-col gap-6 px-5 pb-6 md:px-8">
        <AchievementsHeader />
        {isError && achievements.length > 0 && <RefreshNotice onRetry={() => void refetch()} />}
        {isError && achievements.length === 0 ? (
          <section className="flex flex-col items-center gap-4 py-12 text-center" role="alert">
            <Award className="text-muted-foreground size-10" />
            <div className="flex flex-col gap-2">
              <h2 className="font-semibold">Нагороди не завантажилися</h2>
              <p className="text-muted-foreground text-sm">
                Спробуй ще раз — твій прогрес збережено.
              </p>
            </div>
            <Button variant="outline" onClick={() => void refetch()}>
              Спробувати ще
            </Button>
          </section>
        ) : tracks.length === 0 ? (
          <section className="flex flex-col items-center gap-4 py-12 text-center">
            <RewardEmblem family="1rm" size="large" />
            <h2 className="text-lg font-semibold">Колекція ще готується</h2>
            <p className="text-muted-foreground max-w-xs text-sm leading-6">
              Коли нагороди стануть доступними, тут з’являться цілі та твій прогрес.
            </p>
            <Link to="/workout/new" className={buttonVariants({ variant: "primary" })}>
              Почати тренування
            </Link>
          </section>
        ) : (
          <>
            <section className="flex flex-col gap-4" aria-labelledby="collection-summary">
              <div className="flex items-center justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-2">
                  <h2 id="collection-summary" className="text-muted-foreground text-sm">
                    Нагород у колекції
                  </h2>
                  <p className="flex items-baseline gap-2 tabular-nums">
                    <span className="text-4xl font-medium tracking-tight">{earned}</span>
                    <span className="text-muted-foreground text-lg">/ {achievements.length}</span>
                  </p>
                </div>
                <CollectionRing value={percent} />
              </div>
              <TierCounts counts={tierCounts} />
            </section>

            {unseenCount > 0 && (
              <Button
                variant="secondary"
                className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 h-auto justify-between gap-3 px-4 py-4 whitespace-normal motion-safe:duration-500"
                onClick={() => setSelectedKey(unseenTracks[0].key)}
              >
                <span className="flex items-center gap-3 text-left">
                  <span className="bg-background flex size-10 shrink-0 items-center justify-center rounded-full">
                    <Sparkles className="text-primary" />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span>Нові нагороди: {unseenCount}</span>
                    <span className="text-muted-foreground text-xs font-normal">
                      Твоя робота має значення. Переглянь результат.
                    </span>
                  </span>
                </span>
                <ChevronRight data-icon="inline-end" />
              </Button>
            )}

            {closest ? (
              <NextReward track={closest} onSelect={() => setSelectedKey(closest.key)} />
            ) : (
              <div className="bg-accent text-accent-foreground flex items-center gap-3 rounded-xl p-4">
                <Trophy className="size-5 shrink-0" />
                <p className="text-sm">
                  Усю колекцію зібрано. Кожна нагорода — результат твоєї роботи.
                </p>
              </div>
            )}

            <section className="flex flex-col gap-4" aria-labelledby="collection-title">
              <h2 id="collection-title" className="text-base font-semibold">
                Значки
              </h2>
              <div className="scrollbar-none overflow-x-auto">
                <ToggleGroup
                  value={[filter]}
                  onValueChange={(values) => {
                    const value = values[0];
                    if (value === "all" || value === "progress" || value === "earned")
                      setFilter(value);
                  }}
                  aria-label="Фільтр колекції"
                  spacing={1}
                >
                  <ToggleGroupItem value="all">Усі · {tracks.length}</ToggleGroupItem>
                  <ToggleGroupItem value="progress">
                    У процесі · {inProgress.length}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="earned">Здобуті · {earnedTracks.length}</ToggleGroupItem>
                </ToggleGroup>
              </div>
              {filter !== "all" && (
                <p className="text-muted-foreground text-xs leading-5">
                  {filter === "earned"
                    ? "Значки, у яких уже здобуто хоча б один рівень."
                    : "Значки, у яких ще можна відкрити наступний рівень."}
                </p>
              )}
              <p className="sr-only" role="status">
                Показано значків: {visibleTracks.length}
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {visibleTracks.map((track) => (
                  <CollectionItem
                    key={track.key}
                    track={track}
                    onSelect={() => setSelectedKey(track.key)}
                  />
                ))}
              </div>
              {visibleTracks.length === 0 && (
                <div className="flex flex-col items-center gap-3 py-8 text-center">
                  <Star className="text-muted-foreground size-8" />
                  <p className="text-sm font-medium">
                    {filter === "earned" ? "Перші нагороди ще попереду" : "Усі цілі пройдено"}
                  </p>
                  <p className="text-muted-foreground max-w-xs text-sm leading-6">
                    {filter === "earned"
                      ? "Завершуй тренування — значки відкриватимуться автоматично."
                      : "Переглянь значки, які вже є у твоїй колекції."}
                  </p>
                  <Button variant="outline" onClick={() => setFilter("all")}>
                    Переглянути всі
                  </Button>
                </div>
              )}
            </section>
          </>
        )}
      </div>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90dvh] max-w-lg overflow-y-auto rounded-t-3xl px-0 pt-0 motion-reduce:transition-none"
        showCloseButton={false}
        ref={sheetRef}
      >
        {selected && (
          <RewardDetails
            key={selected.key}
            track={selected}
            remainingNew={otherUnseen.length}
            onNext={openNextUnseen}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
