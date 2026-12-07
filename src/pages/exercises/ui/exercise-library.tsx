import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowLeft, Plus, Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import {
  type ExerciseCatalogItem,
  ExerciseDetailsDialog,
  useArchiveExercise,
  usePopularExerciseIds,
} from "@/entities/exercise";
import { useAuth } from "@/shared/auth";
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS, type MuscleGroup } from "@/shared/config";
import { cn } from "@/shared/lib";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Field,
  FieldLabel,
  Input,
  PageHeader,
} from "@/shared/ui";

import { type ExercisesSearch, normalizeExerciseQuery } from "../model/search";
import { ExerciseLibraryResults } from "./exercise-library-results";
import { ExerciseOverview } from "./exercise-overview";

interface ExerciseLibraryProps {
  exercises: ExerciseCatalogItem[];
}

export function ExerciseLibrary({ exercises }: ExerciseLibraryProps) {
  const archiveMutation = useArchiveExercise();
  const { user } = useAuth();
  const { data: popularExerciseIds = [] } = usePopularExerciseIds();
  const urlSearch = useSearch({ from: "/app/exercises" });
  const navigate = useNavigate({ from: "/exercises" });
  const urlQuery = urlSearch.q ?? "";
  const searchOpen = urlSearch.search === true || Boolean(urlQuery);
  const [searchDraft, setSearchDraft] = useState(urlQuery);
  const [prevUrl, setPrevUrl] = useState({ query: urlQuery, open: searchOpen });
  if (prevUrl.query !== urlQuery || prevUrl.open !== searchOpen) {
    const wasInSync = (normalizeExerciseQuery(searchDraft) ?? "") === prevUrl.query;
    if (wasInSync || (prevUrl.open && !searchOpen)) {
      setSearchDraft(urlQuery);
    }
    setPrevUrl({ query: urlQuery, open: searchOpen });
  }
  const searchRef = useRef<HTMLInputElement>(null);
  const showAll = urlSearch.all === true;
  const activeGroup: MuscleGroup | "all" = urlSearch.group ?? "all";
  const activeEquipment = urlSearch.equipment ?? "all";
  const [detailsTarget, setDetailsTarget] = useState<ExerciseCatalogItem | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ExerciseCatalogItem | null>(null);

  const updateSearch = (next: ExercisesSearch, options?: { replace?: boolean }) => {
    void navigate({
      search: next,
      replace: options?.replace ?? false,
      resetScroll: false,
    });
  };

  const filtered = useMemo(() => {
    const normalizedSearch = searchDraft.trim().toLocaleLowerCase("uk");
    return exercises.filter((exercise) => {
      const matchesSearch = [
        exercise.name,
        exercise.muscle_group && MUSCLE_GROUP_LABELS[exercise.muscle_group as MuscleGroup],
        exercise.equipment && EQUIPMENT_LABELS[exercise.equipment],
        ...exercise.muscles.map((muscle) => muscle.name),
      ].some((value) => value?.toLocaleLowerCase("uk").includes(normalizedSearch));
      const matchesGroup = activeGroup === "all" || exercise.muscle_group === activeGroup;
      const matchesEquipment = activeEquipment === "all" || exercise.equipment === activeEquipment;
      return matchesSearch && matchesGroup && matchesEquipment;
    });
  }, [activeEquipment, activeGroup, exercises, searchDraft]);

  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const exercise of exercises) {
      if (exercise.muscle_group) {
        counts.set(exercise.muscle_group, (counts.get(exercise.muscle_group) ?? 0) + 1);
      }
    }
    return counts;
  }, [exercises]);

  const popularExercises = useMemo(() => {
    const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    return popularExerciseIds
      .flatMap((id) => {
        const exercise = exerciseById.get(id);
        return exercise ? [exercise] : [];
      })
      .slice(0, 3);
  }, [exercises, popularExerciseIds]);

  const browsingResults =
    searchOpen || showAll || activeGroup !== "all" || activeEquipment !== "all";

  const handleArchive = () => {
    if (!archiveTarget) return;
    archiveMutation.mutate(archiveTarget.id, {
      onSuccess: () => setArchiveTarget(null),
    });
  };

  const resetFilters = () => {
    setSearchDraft("");
    updateSearch({}, { replace: true });
    window.scrollTo({ top: 0 });
  };

  const openSearch = () => {
    if (!searchOpen) {
      updateSearch({ ...urlSearch, search: true });
    }
    window.requestAnimationFrame(() => searchRef.current?.focus());
  };

  const closeSearch = () => {
    setSearchDraft("");
    const { group, equipment, all } = urlSearch;
    updateSearch({ group, equipment, all }, { replace: true });
  };

  const handleSearchChange = (value: string) => {
    const normalized = normalizeExerciseQuery(value);
    setSearchDraft(value);
    updateSearch({ ...urlSearch, search: true, q: normalized }, { replace: searchOpen });
  };

  const enterBrowse = (next: ExercisesSearch) => {
    updateSearch(next);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pb-6 md:px-8">
      {!searchOpen && (
        <PageHeader key="header">
          <div className="w-full">
            {browsingResults ? (
              <div className="grid grid-cols-[3rem_minmax(0,1fr)_3rem] items-center gap-2">
                <Button
                  variant="secondary"
                  size="icon-lg"
                  className="rounded-full"
                  onClick={resetFilters}
                  aria-label="Повернутися до огляду вправ"
                >
                  <ArrowLeft />
                </Button>
                <h1 className="text-center text-lg leading-snug font-semibold">
                  {activeGroup !== "all"
                    ? MUSCLE_GROUP_LABELS[activeGroup]
                    : activeEquipment !== "all"
                      ? EQUIPMENT_LABELS[activeEquipment]
                      : "Усі вправи"}
                </h1>
                <Button
                  variant="secondary"
                  size="icon-lg"
                  className="rounded-full"
                  onClick={openSearch}
                  aria-label="Пошук вправ"
                >
                  <Search />
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <h1 className="min-w-0 text-xl font-medium tracking-tight">Вправи</h1>
                <Button
                  variant="outline"
                  size="icon"
                  render={<Link to="/exercises/new" />}
                  nativeButton={false}
                  aria-label="Додати вправу"
                >
                  <Plus />
                </Button>
              </div>
            )}
          </div>
        </PageHeader>
      )}

      {(!browsingResults || searchOpen) && (
        <PageHeader
          key="search"
          className={cn(
            "gap-2",
            !searchOpen &&
              "relative top-auto z-auto min-h-0 border-0 bg-transparent pt-0 pb-0 backdrop-blur-none before:hidden"
          )}
        >
          {searchOpen && <h1 className="sr-only">Пошук вправ</h1>}
          <Field className="min-w-0 flex-1">
            <FieldLabel htmlFor="exercise-search" className="sr-only">
              Пошук вправ
            </FieldLabel>
            <div className="relative">
              <Search
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
                aria-hidden="true"
              />
              <Input
                ref={searchRef}
                id="exercise-search"
                type="search"
                placeholder="Пошук вправ або м’язів"
                value={searchDraft}
                onFocus={() => {
                  if (!searchOpen) updateSearch({ ...urlSearch, search: true });
                }}
                onChange={(event) => handleSearchChange(event.target.value)}
                className="h-12 rounded-full pl-12"
              />
            </div>
          </Field>
          {searchOpen && (
            <Button
              variant="secondary"
              size="icon-lg"
              className="rounded-full"
              onClick={closeSearch}
              aria-label="Закрити пошук"
            >
              <X />
            </Button>
          )}
        </PageHeader>
      )}

      {!browsingResults ? (
        <ExerciseOverview
          popularExercises={popularExercises}
          groupCounts={groupCounts}
          currentUserId={user?.id}
          onShowAll={() => enterBrowse({ all: true })}
          onSelectGroup={(group) => enterBrowse({ group })}
          onSelectEquipment={(equipment) => enterBrowse({ equipment })}
          onSelectExercise={setDetailsTarget}
          onArchiveExercise={setArchiveTarget}
        />
      ) : (
        <ExerciseLibraryResults
          filtered={filtered}
          totalCount={exercises.length}
          activeGroup={activeGroup}
          activeEquipment={activeEquipment}
          currentUserId={user?.id}
          onGroupChange={(nextGroup) =>
            updateSearch(
              {
                ...urlSearch,
                group: nextGroup,
                all:
                  !nextGroup && !urlSearch.equipment
                    ? searchOpen
                      ? urlSearch.all
                      : true
                    : undefined,
              },
              { replace: true }
            )
          }
          onEquipmentChange={(nextEquipment) =>
            updateSearch(
              {
                ...urlSearch,
                equipment: nextEquipment,
                all:
                  !urlSearch.group && !nextEquipment
                    ? searchOpen
                      ? urlSearch.all
                      : true
                    : undefined,
              },
              { replace: true }
            )
          }
          onResetFilters={resetFilters}
          onSelectExercise={setDetailsTarget}
          onArchiveExercise={setArchiveTarget}
        />
      )}

      <Dialog open={!!archiveTarget} onOpenChange={() => setArchiveTarget(null)}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle>Видалити вправу?</DialogTitle>
            <DialogDescription>
              Вправа &quot;{archiveTarget?.name}&quot; зникне з бібліотеки, але залишиться в історії
              тренувань.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setArchiveTarget(null)}>
              Скасувати
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onClick={handleArchive}
              disabled={archiveMutation.isPending}
            >
              {archiveMutation.isPending ? "Видаляю..." : "Видалити"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ExerciseDetailsDialog
        exercise={detailsTarget}
        open={detailsTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDetailsTarget(null);
        }}
      />
    </div>
  );
}
