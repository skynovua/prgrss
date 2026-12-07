import { Link } from "@tanstack/react-router";
import { Award, ChevronRight, Sparkles, Star, Trophy } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { useAchievements, useMarkAchievementsSeen } from "@/entities/achievement";
import {
  Button,
  buttonVariants,
  RefreshNotice,
  Sheet,
  SheetContent,
  ToggleGroup,
  ToggleGroupItem,
} from "@/shared/ui";

import {
  buildAchievementTracks,
  getBestTier,
  getClosestTrack,
  getNextTier,
  getTierCounts,
  getUnseenRewards,
  isEarned,
  sortCollection,
} from "../model/achievement-tracks";
import { AchievementsHeader, AchievementsLoading } from "./achievements-loading";
import { CollectionItem, NextReward } from "./collection-item";
import { RewardDetails } from "./reward-details-sheet";
import { CollectionRing, RewardEmblem, TierCounts } from "./reward-emblem";

type CollectionFilter = "all" | "progress" | "earned";

const EMPTY_ACHIEVEMENTS: NonNullable<ReturnType<typeof useAchievements>["data"]> = [];

export default function AchievementsPage() {
  const { data, isPending, isError, refetch } = useAchievements();
  const achievements = data ?? EMPTY_ACHIEVEMENTS;
  const markSeen = useMarkAchievementsSeen();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<CollectionFilter>("all");
  const sheetRef = useRef<HTMLDivElement>(null);

  const summary = useMemo(() => {
    const tracks = buildAchievementTracks(achievements);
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
    return {
      tracks,
      closest,
      earned,
      percent,
      unseenTracks,
      unseenCount,
      inProgress,
      earnedTracks,
      tierCounts,
    };
  }, [achievements]);

  const visibleTracks = useMemo(
    () =>
      sortCollection(
        filter === "progress"
          ? summary.inProgress
          : filter === "earned"
            ? summary.earnedTracks
            : summary.tracks,
        filter === "progress"
      ),
    [filter, summary.earnedTracks, summary.inProgress, summary.tracks]
  );

  const selected = useMemo(
    () => summary.tracks.find((track) => track.key === selectedKey),
    [selectedKey, summary.tracks]
  );
  const otherUnseen = useMemo(
    () => summary.unseenTracks.filter((track) => track.key !== selectedKey),
    [selectedKey, summary.unseenTracks]
  );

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
        ) : summary.tracks.length === 0 ? (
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
                    <span className="text-4xl font-medium tracking-tight">{summary.earned}</span>
                    <span className="text-muted-foreground text-lg">/ {achievements.length}</span>
                  </p>
                </div>
                <CollectionRing value={summary.percent} />
              </div>
              <TierCounts counts={summary.tierCounts} />
            </section>

            {summary.unseenCount > 0 && (
              <Button
                variant="secondary"
                className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 h-auto justify-between gap-3 px-4 py-4 whitespace-normal motion-safe:duration-500"
                onClick={() => setSelectedKey(summary.unseenTracks[0].key)}
              >
                <span className="flex items-center gap-3 text-left">
                  <span className="bg-background flex size-10 shrink-0 items-center justify-center rounded-full">
                    <Sparkles className="text-primary" />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span>Нові нагороди: {summary.unseenCount}</span>
                    <span className="text-muted-foreground text-xs font-normal">
                      Твоя робота має значення. Переглянь результат.
                    </span>
                  </span>
                </span>
                <ChevronRight data-icon="inline-end" />
              </Button>
            )}

            {summary.closest ? (
              <NextReward
                track={summary.closest}
                onSelect={() => setSelectedKey(summary.closest!.key)}
              />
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
                  <ToggleGroupItem value="all">Усі · {summary.tracks.length}</ToggleGroupItem>
                  <ToggleGroupItem value="progress">
                    У процесі · {summary.inProgress.length}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="earned">
                    Здобуті · {summary.earnedTracks.length}
                  </ToggleGroupItem>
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
