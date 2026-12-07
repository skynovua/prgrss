import { Link } from "@tanstack/react-router";
import { Award, Dumbbell, Moon, Plus, Sun, User } from "lucide-react";

import { useAchievements } from "@/entities/achievement";
import { cn, useTodayKey } from "@/shared/lib";
import { useTheme } from "@/shared/theme";
import {
  Badge,
  Button,
  buttonVariants,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  PageError,
  PageHeader,
  RefreshNotice,
  Skeleton,
} from "@/shared/ui";

import { useDashboard } from "../model/use-dashboard";
import { DashboardData, DashboardDataLoading } from "./dashboard-data";
import { DashboardPrograms } from "./dashboard-programs";

const LOCALE = "uk-UA";

export default function DashboardPage() {
  const { data, isPending, isError, fetchStatus, refetch } = useDashboard();
  const { data: achievements } = useAchievements();
  const { resolvedTheme, setTheme } = useTheme();
  const todayKey = useTodayKey();

  const profile = data?.profile;
  const newAchievementsCount = new Set(
    (achievements ?? [])
      .filter(
        (achievement) => achievement.unlocked && achievement.unlockedAt && !achievement.seenAt
      )
      .map((achievement) => achievement.familyKey)
  ).size;
  const date = new Date(`${todayKey}T12:00:00`).toLocaleDateString(LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="flex flex-1 flex-col gap-7 px-5 pb-6 md:px-8">
      <PageHeader className="flex items-center justify-between gap-4">
        <span className="font-logo text-xl tracking-normal" aria-label="PRGRSS">
          PR<span className="text-primary">G</span>RSS
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={
              resolvedTheme === "light" ? "Увімкнути темну тему" : "Увімкнути світлу тему"
            }
            onClick={() => setTheme(resolvedTheme === "light" ? "dark" : "light")}
          >
            {resolvedTheme === "light" ? <Moon /> : <Sun />}
          </Button>
          <Link
            to="/achievements"
            aria-label={
              newAchievementsCount > 0 ? `Досягнення: ${newAchievementsCount} нових` : "Досягнення"
            }
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative")}
          >
            <Award />
            {newAchievementsCount > 0 && (
              <span className="bg-primary ring-background absolute top-2 right-2 size-2 rounded-full ring-2" />
            )}
          </Link>
          <Link
            to="/settings"
            aria-label="Відкрити профіль"
            className="ml-2 flex size-11 shrink-0 items-center justify-center"
          >
            {profile?.avatarUrl ? (
              <img src={profile.avatarUrl} alt="" className="size-9 rounded-full object-cover" />
            ) : profile ? (
              <span className="bg-secondary text-secondary-foreground flex size-9 items-center justify-center rounded-full text-sm font-medium">
                {profile.displayName.charAt(0).toUpperCase()}
              </span>
            ) : isPending && fetchStatus !== "paused" ? (
              <Skeleton className="size-9 rounded-full" aria-hidden="true" />
            ) : (
              <User className="text-muted-foreground size-5" aria-hidden="true" />
            )}
          </Link>
        </div>
      </PageHeader>
      {isError && data && <RefreshNotice onRetry={() => void refetch()} />}

      <section className="flex flex-col gap-2">
        <p className="text-muted-foreground text-sm first-letter:uppercase">{date}</p>
        {isPending && fetchStatus !== "paused" && !profile ? (
          <Skeleton className="h-9 w-64 max-w-full" aria-hidden="true" />
        ) : (
          <h1 className="font-heading text-3xl leading-tight font-medium tracking-tight">
            {profile ? `Привіт, ${profile.displayName}.` : "Привіт!"}
          </h1>
        )}
      </section>

      <Card className="gap-4 py-5">
        <CardHeader className="gap-3 px-5">
          <div className="flex items-center justify-between gap-3">
            <span className="bg-accent text-accent-foreground flex size-11 items-center justify-center rounded-xl">
              <Dumbbell className="size-5" />
            </span>
            <Badge variant="secondary">Твій час для себе</Badge>
          </div>
          <CardTitle className="text-xl">Нове тренування</CardTitle>
          <CardDescription>Крок за кроком. Підхід за підходом.</CardDescription>
        </CardHeader>
        <CardFooter className="px-5">
          <Link
            to="/workout/new"
            className={cn(buttonVariants({ variant: "primary", size: "lg" }), "w-full")}
          >
            <Plus data-icon="inline-start" />
            Почати тренування
          </Link>
        </CardFooter>
      </Card>

      {isPending && fetchStatus === "paused" ? (
        <PageError
          title="Немає з’єднання"
          description="Дані головної завантажаться, коли з’єднання відновиться."
        />
      ) : isPending ? (
        <DashboardDataLoading onRetry={() => void refetch()} />
      ) : data ? (
        <DashboardData data={data} todayKey={todayKey} />
      ) : (
        <PageError title="Не вдалося завантажити дані" onRetry={() => void refetch()} />
      )}
      <DashboardPrograms />
    </div>
  );
}
