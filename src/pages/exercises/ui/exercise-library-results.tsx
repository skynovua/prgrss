import { Search } from "lucide-react";

import type { ExerciseCatalogItem } from "@/entities/exercise";
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS, type MuscleGroup } from "@/shared/config";
import {
  Button,
  Card,
  CardContent,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";

import { ExerciseListItem } from "./exercise-list-item";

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

interface ExerciseLibraryResultsProps {
  filtered: ExerciseCatalogItem[];
  totalCount: number;
  activeGroup: MuscleGroup | "all";
  activeEquipment: string;
  currentUserId?: string;
  onGroupChange: (group: MuscleGroup | undefined) => void;
  onEquipmentChange: (equipment: string | undefined) => void;
  onResetFilters: () => void;
  onSelectExercise: (exercise: ExerciseCatalogItem) => void;
  onArchiveExercise: (exercise: ExerciseCatalogItem) => void;
}

export function ExerciseLibraryResults({
  filtered,
  totalCount,
  activeGroup,
  activeEquipment,
  currentUserId,
  onGroupChange,
  onEquipmentChange,
  onResetFilters,
  onSelectExercise,
  onArchiveExercise,
}: ExerciseLibraryResultsProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2">
        <Select
          items={GROUP_SELECT_ITEMS}
          value={activeGroup}
          onValueChange={(value) => {
            if (value && (value === "all" || Object.hasOwn(MUSCLE_GROUP_LABELS, value))) {
              onGroupChange(value === "all" ? undefined : (value as MuscleGroup));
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
              onEquipmentChange(value === "all" ? undefined : value);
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
        Знайдено {filtered.length} із {totalCount}
      </p>
      <div className="divide-border divide-y">
        {filtered.map((exercise) => (
          <ExerciseListItem
            key={exercise.id}
            exercise={exercise}
            canArchive={Boolean(exercise.is_custom && exercise.user_id === currentUserId)}
            onSelect={onSelectExercise}
            onArchive={onArchiveExercise}
          />
        ))}
      </div>
      {filtered.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
            <Search className="text-muted-foreground size-5" />
            <p className="text-sm font-medium">Нічого не знайдено</p>
            <p className="text-muted-foreground text-sm">Спробуй змінити пошук або фільтри.</p>
            <Button variant="outline" onClick={onResetFilters}>
              Скинути фільтри
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
