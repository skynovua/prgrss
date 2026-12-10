import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  redirect,
} from "@tanstack/react-router";

import { AppLayout } from "@/app/ui/app-layout";
import {
  anatomicalMusclesQueryOptions,
  exerciseCatalogOptions,
  ExerciseLibraryLoading,
  popularExerciseIdsQueryOptions,
} from "@/entities/exercise";
import { profileQueryOptions } from "@/entities/profile";
import { previousSetsQueryOptions, WorkoutLoading } from "@/entities/workout";
import { programsQueryOptions } from "@/features/program";
import { AchievementsLoading } from "@/pages/achievements/index.loading";
import AuthCallbackPage from "@/pages/auth-callback";
import { validateCalendarSearch } from "@/pages/calendar/index.loading";
import DashboardPage, { dashboardQueryOptions } from "@/pages/dashboard";
import { validateExercisesSearch } from "@/pages/exercises/index.loading";
import LoginPage from "@/pages/login";
import {
  validateProgramDetailSearch,
  validateProgramsSearch,
} from "@/pages/programs/index.loading";
import { ProgressLoading } from "@/pages/progress/index.loading";
import {
  ProgressBodyLoading,
  validateBodyProgressSearch,
} from "@/pages/progress-body/index.loading";
import { ExerciseProgressLoading } from "@/pages/progress-exercise/index.loading";
import type { AuthContextType } from "@/shared/auth";
import { PageError, Toaster } from "@/shared/ui";

interface RouterContext {
  auth: AuthContextType;
  queryClient: QueryClient;
}

const SAFE_EXERCISE_RETURN_PATH =
  /^\/(?:progress|exercises|programs(?:\/[^/?#]+)?|workout\/(?:new|[^/?#]+(?:\/edit)?))$/;

function validateWorkoutReturnSearch(search: Record<string, unknown>): { from?: string } {
  return {
    from:
      typeof search.from === "string" && /^\/calendar(?:\?|$)/.test(search.from)
        ? search.from
        : undefined,
  };
}

function validateExerciseProgressSearch(search: Record<string, unknown>): { from?: string } {
  return {
    from:
      typeof search.from === "string" && SAFE_EXERCISE_RETURN_PATH.test(search.from)
        ? search.from
        : undefined,
  };
}

// --- Root layout ---
const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: () => (
    <>
      <Outlet />
      <Toaster
        position="top-center"
        style={{ top: "calc(env(safe-area-inset-top, 0px) + 12px)" }}
      />
    </>
  ),
});

// --- Index route: redirect to dashboard ---
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});

// --- Login ---
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  beforeLoad: ({ context }) => {
    if (!context.auth.loading && context.auth.user) {
      throw redirect({ to: "/dashboard" });
    }
  },
  component: LoginPage,
});

// --- Auth callback ---
const authCallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/auth/callback",
  component: AuthCallbackPage,
});

// --- App layout (authenticated) ---
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "app",
  beforeLoad: ({ context }) => {
    if (context.auth.loading) {
      return;
    }

    if (context.auth.user) {
      void context.queryClient.prefetchQuery(exerciseCatalogOptions(context.auth.user.id));
      void context.queryClient.prefetchQuery(popularExerciseIdsQueryOptions(context.auth.user.id));
      return;
    }

    throw redirect({ to: "/login" });
  },
  component: AppLayout,
});

// --- App child routes ---
const dashboardRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/dashboard",
  component: DashboardPage,
  loader: ({ context }) => {
    if (context.auth.user) {
      void context.queryClient.prefetchQuery(dashboardQueryOptions);
      void context.queryClient.prefetchQuery(programsQueryOptions(context.auth.user.id));
    }
  },
});

const calendarRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/calendar",
  validateSearch: validateCalendarSearch,
  component: lazyRouteComponent(() => import("@/pages/calendar")),
});

const exercisesRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/exercises",
  validateSearch: validateExercisesSearch,
  component: lazyRouteComponent(() => import("@/pages/exercises")),
  pendingComponent: ExerciseLibraryLoading,
  loader: ({ context }) => {
    if (context.auth.user) {
      void context.queryClient.prefetchQuery(anatomicalMusclesQueryOptions);
    }
  },
});

const exerciseNewRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/exercises/new",
  component: lazyRouteComponent(() => import("@/pages/exercise-new")),
  loader: ({ context }) => {
    if (context.auth.user) void context.queryClient.prefetchQuery(anatomicalMusclesQueryOptions);
  },
});

const workoutNewRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/workout/new",
  component: lazyRouteComponent(() => import("@/pages/workout-new")),
  loader: ({ context }) => {
    if (!context.auth.user) return;
    void context.queryClient.prefetchQuery(previousSetsQueryOptions);
    void context.queryClient.prefetchQuery(profileQueryOptions);
  },
});

const workoutDetailRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/workout/$id",
  validateSearch: validateWorkoutReturnSearch,
  component: lazyRouteComponent(() => import("@/pages/workout-detail")),
  pendingComponent: () => <WorkoutLoading view="detail" />,
});

const workoutEditRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/workout/$id/edit",
  validateSearch: validateWorkoutReturnSearch,
  component: lazyRouteComponent(() => import("@/pages/workout-edit")),
  pendingComponent: () => <WorkoutLoading view="edit" />,
  loader: ({ context }) => {
    if (!context.auth.user) return;
    void context.queryClient.prefetchQuery(previousSetsQueryOptions);
    void context.queryClient.prefetchQuery(profileQueryOptions);
  },
});

const progressRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/progress",
  component: lazyRouteComponent(() => import("@/pages/progress")),
  pendingComponent: ProgressLoading,
});

const progressBodyRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/progress/body",
  validateSearch: validateBodyProgressSearch,
  component: lazyRouteComponent(() => import("@/pages/progress-body")),
  pendingComponent: ProgressBodyLoading,
});

const exerciseProgressRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/progress/exercise/$exerciseId",
  validateSearch: validateExerciseProgressSearch,
  component: lazyRouteComponent(() => import("@/pages/progress-exercise")),
  pendingComponent: ExerciseProgressLoading,
});

const settingsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/settings",
  component: lazyRouteComponent(() => import("@/pages/settings")),
  loader: ({ context }) => {
    if (context.auth.user) void context.queryClient.prefetchQuery(profileQueryOptions);
  },
});

const programsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/programs",
  validateSearch: validateProgramsSearch,
  component: lazyRouteComponent(() => import("@/pages/programs")),
});

const programDetailRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/programs/$id",
  validateSearch: validateProgramDetailSearch,
  component: lazyRouteComponent(() => import("@/pages/programs"), "ProgramDetailPage"),
});

const achievementsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/achievements",
  component: lazyRouteComponent(() => import("@/pages/achievements")),
  pendingComponent: AchievementsLoading,
});

const installRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/install",
  component: lazyRouteComponent(() => import("@/pages/install")),
});

// --- Route tree ---
const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  authCallbackRoute,
  installRoute,
  appRoute.addChildren([
    dashboardRoute,
    calendarRoute,
    exercisesRoute,
    exerciseNewRoute,
    workoutNewRoute,
    workoutDetailRoute,
    workoutEditRoute,
    progressRoute,
    progressBodyRoute,
    exerciseProgressRoute,
    settingsRoute,
    programsRoute,
    programDetailRoute,
    achievementsRoute,
  ]),
]);

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  defaultPendingMs: 150,
  defaultPendingMinMs: 0,
  defaultErrorComponent: () => (
    <PageError title="Сторінка не відкрилася" onRetry={() => window.location.reload()} />
  ),
  context: {
    auth: undefined!,
    queryClient: undefined!,
  },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
