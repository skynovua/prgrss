import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Dumbbell,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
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
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Field,
  FieldLabel,
  Input,
  MuscleGroupIcon,
  PageHeader,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";

import { type ExercisesSearch, normalizeExerciseQuery } from "../model/search";

const exercisePluralRules = new Intl.PluralRules("uk-UA");
const exerciseCountLabels = { one: "вправа", few: "вправи", many: "вправ", other: "вправ" };
const MUSCLE_GROUPS = Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[];
const EQUIPMENT_KEYS = Object.keys(EQUIPMENT_LABELS);
const GROUP_SELECT_ITEMS = [
  { value: "all", label: "Усі групи м’язів" },
  ...MUSCLE_GROUPS.map((group) => ({ value: group, label: MUSCLE_GROUP_LABELS[group] })),
];
const EQUIPMENT_SELECT_ITEMS = [
  { value: "all", label: "Усе обладнання" },
  ...EQUIPMENT_KEYS.map((equipment) => ({ value: equipment, label: EQUIPMENT_LABELS[equipment] })),
];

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

  const handleArchive = () => {
    if (!archiveTarget) return;
    archiveMutation.mutate(archiveTarget.id, {
      onSuccess: () => setArchiveTarget(null),
    });
  };

  const browsingResults =
    searchOpen || showAll || activeGroup !== "all" || activeEquipment !== "all";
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
  const renderExercise = (exercise: ExerciseCatalogItem) => {
    const primaryMuscles = exercise.muscles
      .filter((muscle) => muscle.activationScore >= 8)
      .slice(0, 2)
      .map((muscle) => muscle.name)
      .join(" · ");
    const muscleLabel =
      primaryMuscles ||
      (exercise.muscle_group && MUSCLE_GROUP_LABELS[exercise.muscle_group as MuscleGroup]);
    return (
      <div key={exercise.id} className="flex items-center gap-2">
        <button
          type="button"
          className="hover:bg-muted focus-visible:ring-ring -mx-2 flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 py-2 text-left outline-none focus-visible:ring-2"
          onClick={() => setDetailsTarget(exercise)}
        >
          <div
            className="bg-muted flex size-12 shrink-0 items-center justify-center rounded-2xl [&_svg]:size-6 [&>div]:bg-transparent"
            aria-hidden="true"
          >
            {exercise.muscle_group ? (
              <MuscleGroupIcon group={exercise.muscle_group as MuscleGroup} size="md" />
            ) : (
              <Dumbbell className="text-muted-foreground" />
            )}
          </div>
          <span className="min-w-0 flex-1">
            <span className="block text-sm leading-snug font-medium">{exercise.name}</span>
            <span className="text-muted-foreground mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              {muscleLabel && <span>{muscleLabel}</span>}
              {muscleLabel && exercise.equipment && <span aria-hidden="true">·</span>}
              {exercise.equipment && <span>{EQUIPMENT_LABELS[exercise.equipment]}</span>}
              {exercise.is_custom && <Badge variant="secondary">Власна</Badge>}
            </span>
          </span>
          <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
        </button>
        {exercise.is_custom && exercise.user_id === user?.id && (
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive shrink-0"
            onClick={() => setArchiveTarget(exercise)}
            aria-label={`Видалити вправу ${exercise.name}`}
          >
            <Trash2 />
          </Button>
        )}
      </div>
    );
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
        <div className="flex flex-col gap-8">
          {popularExercises.length > 0 && (
            <section className="flex flex-col gap-2" aria-labelledby="popular-exercises-title">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 id="popular-exercises-title" className="text-lg font-semibold">
                    Твої вправи
                  </h2>
                  <p className="text-muted-foreground text-xs">Ті, які ти виконуєш найчастіше</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => enterBrowse({ all: true })}>
                  Усі <ArrowRight data-icon="inline-end" />
                </Button>
              </div>
              <div className="divide-border divide-y">{popularExercises.map(renderExercise)}</div>
            </section>
          )}
          <section className="flex flex-col gap-3" aria-labelledby="muscle-groups-title">
            <div>
              <h2 id="muscle-groups-title" className="text-lg font-semibold">
                За групою м’язів
              </h2>
              <p className="text-muted-foreground text-sm">Обери, що хочеш тренувати</p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {MUSCLE_GROUPS.map((group) => {
                const count = groupCounts.get(group) ?? 0;
                return (
                  <button
                    key={group}
                    type="button"
                    onClick={() => enterBrowse({ group })}
                    className="bg-secondary hover:bg-accent focus-visible:ring-ring relative flex min-h-28 min-w-0 flex-col items-start justify-end overflow-hidden rounded-2xl p-4 text-left outline-none focus-visible:ring-2"
                  >
                    <div
                      className="text-muted-foreground pointer-events-none absolute top-1 right-1 opacity-50 [&_svg]:size-14 [&_svg]:stroke-[18] [&>div]:size-20 [&>div]:bg-transparent"
                      aria-hidden="true"
                    >
                      <MuscleGroupIcon group={group} />
                    </div>
                    <span className="relative text-base font-semibold">
                      {MUSCLE_GROUP_LABELS[group]}
                    </span>
                    <span className="text-muted-foreground relative text-xs">
                      {count}{" "}
                      {exerciseCountLabels[
                        exercisePluralRules.select(count) as keyof typeof exerciseCountLabels
                      ] ?? "вправ"}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
          <section className="flex flex-col gap-3" aria-labelledby="equipment-title">
            <div>
              <h2 id="equipment-title" className="text-lg font-semibold">
                За обладнанням
              </h2>
              <p className="text-muted-foreground text-sm">Знайди вправи під свій простір</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT_KEYS.map((equipment) => (
                <Button
                  key={equipment}
                  variant="secondary"
                  onClick={() => enterBrowse({ equipment })}
                >
                  {EQUIPMENT_LABELS[equipment]}
                </Button>
              ))}
            </div>
          </section>
          <Button variant="outline" className="w-full" onClick={() => enterBrowse({ all: true })}>
            Переглянути всі вправи <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2">
            <Select
              items={GROUP_SELECT_ITEMS}
              value={activeGroup}
              onValueChange={(value) => {
                if (value && (value === "all" || MUSCLE_GROUPS.includes(value as MuscleGroup))) {
                  const nextGroup = value === "all" ? undefined : (value as MuscleGroup);
                  const nextEquipment = urlSearch.equipment;
                  updateSearch(
                    {
                      ...urlSearch,
                      group: nextGroup,
                      all:
                        !nextGroup && !nextEquipment
                          ? searchOpen
                            ? urlSearch.all
                            : true
                          : undefined,
                    },
                    { replace: true }
                  );
                }
              }}
            >
              <SelectTrigger
                aria-label="Група м’язів"
                className="bg-secondary rounded-full border-transparent"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">Усі групи м’язів</SelectItem>
                  {MUSCLE_GROUPS.map((group) => (
                    <SelectItem key={group} value={group}>
                      {MUSCLE_GROUP_LABELS[group]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select
              items={EQUIPMENT_SELECT_ITEMS}
              value={activeEquipment}
              onValueChange={(value) => {
                if (value && (value === "all" || Object.hasOwn(EQUIPMENT_LABELS, value))) {
                  const nextEquipment = value === "all" ? undefined : value;
                  const nextGroup = urlSearch.group;
                  updateSearch(
                    {
                      ...urlSearch,
                      equipment: nextEquipment,
                      all:
                        !nextGroup && !nextEquipment
                          ? searchOpen
                            ? urlSearch.all
                            : true
                          : undefined,
                    },
                    { replace: true }
                  );
                }
              }}
            >
              <SelectTrigger
                aria-label="Обладнання"
                className="bg-secondary rounded-full border-transparent"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">Усе обладнання</SelectItem>
                  {EQUIPMENT_KEYS.map((equipment) => (
                    <SelectItem key={equipment} value={equipment}>
                      {EQUIPMENT_LABELS[equipment]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <p className="text-muted-foreground text-xs" role="status">
            Знайдено {filtered.length} із {exercises.length}
          </p>
          <div className="divide-border divide-y">{filtered.map(renderExercise)}</div>
          {filtered.length === 0 && (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
                <Search className="text-muted-foreground size-5" />
                <p className="text-sm font-medium">Нічого не знайдено</p>
                <p className="text-muted-foreground text-sm">Спробуй змінити пошук або фільтри.</p>
                <Button variant="outline" onClick={resetFilters}>
                  Скинути фільтри
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Діалог видалення */}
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
