import { supabase } from "@/shared/api";

export async function fetchDashboardData(signal?: AbortSignal) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return null;

  const user = session.user;
  const clientTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const query = supabase.rpc("get_dashboard_data", { client_timezone: clientTimezone });
  const { data: dashboard, error } = await (signal && "abortSignal" in query
    ? query.abortSignal(signal)
    : query);

  if (error) {
    throw error;
  }

  const profile = dashboard?.profile;

  return {
    user,
    profile: {
      avatarUrl: profile?.avatar_url ?? user.user_metadata?.avatar_url ?? null,
      displayName: profile?.display_name ?? user.user_metadata?.name ?? "атлет",
    },
    weekStats: {
      workouts: dashboard?.week_stats?.workouts ?? 0,
      sets: dashboard?.week_stats?.sets ?? 0,
      volume: dashboard?.week_stats?.volume ?? 0,
    },
    prevWeekStats: {
      workouts: dashboard?.prev_week_stats?.workouts ?? 0,
      sets: dashboard?.prev_week_stats?.sets ?? 0,
      volume: dashboard?.prev_week_stats?.volume ?? 0,
    },
    calendarWorkouts:
      dashboard?.calendar_workouts?.map((workout) => ({
        id: workout.id ?? "",
        name: workout.name,
        started_at: workout.started_at ?? "",
        setsCount: workout.sets_count ?? 0,
      })) ?? [],
    streak: dashboard?.streak ?? 0,
  };
}
