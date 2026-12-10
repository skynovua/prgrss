import { Link } from "@tanstack/react-router";

import { cn } from "@/shared/lib";

interface ProgressSectionSwitchProps {
  active: "workouts" | "body";
}

const itemClasses = (isActive: boolean) =>
  cn(
    "text-foreground focus-visible:ring-ring inline-flex h-8 flex-1 items-center justify-center rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2",
    isActive ? "bg-card" : "text-muted-foreground hover:text-foreground"
  );

export function ProgressSectionSwitch({ active }: ProgressSectionSwitchProps) {
  return (
    <nav
      aria-label="Розділи статистики"
      className="bg-accent inline-flex h-10 w-full items-center rounded-full p-1 sm:w-fit"
    >
      <Link
        to="/progress"
        aria-current={active === "workouts" ? "page" : undefined}
        className={itemClasses(active === "workouts")}
      >
        Тренування
      </Link>
      <Link
        to="/progress/body"
        search={{}}
        aria-current={active === "body" ? "page" : undefined}
        className={itemClasses(active === "body")}
      >
        Тіло
      </Link>
    </nav>
  );
}
