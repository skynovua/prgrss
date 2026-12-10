import { ChevronDown, Dumbbell, Timer, Trophy } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib";
import { CardHeader } from "@/shared/ui";

import { formatNewRecordsSummary } from "../model/personal-records";

export function ExerciseCardHeading({
  name,
  timed,
  expanded,
  panelId,
  sets,
  onOpenDetails,
  onToggle,
  actions,
  planned = false,
  instantTransition = false,
  prCount = 0,
}: {
  name: string;
  timed: boolean;
  expanded: boolean;
  panelId: string;
  sets: boolean[];
  onOpenDetails: () => void;
  onToggle: () => void;
  actions: ReactNode;
  planned?: boolean;
  instantTransition?: boolean;
  prCount?: number;
}) {
  const completed = sets.filter(Boolean).length;
  return (
    <CardHeader className="gap-0 group-data-[size=sm]/card:px-3">
      <div className="flex h-16 items-center gap-2">
        <button
          type="button"
          className="bg-secondary text-secondary-foreground focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:outline-none"
          onClick={onOpenDetails}
          aria-label={`Деталі вправи ${name}`}
        >
          {timed ? <Timer className="size-5" /> : <Dumbbell className="size-5" />}
        </button>
        <button
          type="button"
          data-reorder-activation
          className="focus-visible:ring-ring flex h-full min-w-0 flex-1 touch-pan-y items-center rounded-xl text-left select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:outline-none"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          aria-label={`${expanded ? "Згорнути" : "Розгорнути"} вправу ${name}, ${planned ? `заплановано підходів: ${sets.length}` : `виконано ${completed} з ${sets.length} підходів`}${prCount > 0 ? `, ${formatNewRecordsSummary(prCount)}` : ""}`}
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="line-clamp-2 text-sm leading-4 font-semibold" title={name}>
              {name}
            </span>
            <span
              className={cn(
                "grid transition-[grid-template-rows,opacity,transform] duration-250 ease-out motion-reduce:transition-none",
                instantTransition && "transition-none",
                expanded
                  ? "-translate-y-0.5 grid-rows-[0fr] opacity-0"
                  : "translate-y-0 grid-rows-[1fr] opacity-100"
              )}
              aria-hidden="true"
            >
              <span className="min-h-0 overflow-hidden">
                {planned ? (
                  <span className="text-muted-foreground block pt-1 text-xs">
                    Підходів: {sets.length}
                  </span>
                ) : (
                  <span className="flex min-w-0 items-center gap-1 pt-1.5">
                    {sets.map((complete, index) => (
                      <span
                        key={index}
                        className={cn(
                          "h-1 max-w-5 min-w-0 flex-1 rounded-full transition-colors duration-200 motion-reduce:transition-none",
                          complete ? "bg-primary" : "bg-muted-foreground/25"
                        )}
                      />
                    ))}
                  </span>
                )}
              </span>
            </span>
          </span>
          {prCount > 0 && (
            <span
              className="bg-primary/12 text-primary ml-2 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
              aria-hidden="true"
            >
              <Trophy className="size-3" />
              {prCount > 1 ? `PR ×${prCount}` : "PR"}
            </span>
          )}
          <ChevronDown
            className={cn(
              "text-muted-foreground ml-2 size-4 shrink-0 transition-transform duration-250 ease-out motion-reduce:transition-none",
              instantTransition && "transition-none",
              expanded && "rotate-180"
            )}
            aria-hidden="true"
          />
        </button>
        {actions}
      </div>
    </CardHeader>
  );
}
