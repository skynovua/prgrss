import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { withQueryTimeout } from "@/shared/api";

import {
  type Achievement,
  fetchAchievements,
  markAchievementStatesSeen,
} from "../api/achievements";

export function useAchievements() {
  return useQuery({
    queryKey: ["achievements"],
    queryFn: ({ signal }) => withQueryTimeout(fetchAchievements, undefined, signal),
    staleTime: 5 * 60 * 1000,
  });
}

export function useMarkAchievementsSeen() {
  const queryClient = useQueryClient();

  return useCallback(
    async (achievementIds: string[]) => {
      if (achievementIds.length === 0) return;

      const markedAt = await markAchievementStatesSeen(achievementIds);

      if (!markedAt) return;

      queryClient.setQueryData<Achievement[] | undefined>(["achievements"], (current) =>
        current?.map((achievement) =>
          achievementIds.includes(achievement.id)
            ? { ...achievement, seenAt: markedAt }
            : achievement
        )
      );
    },
    [queryClient]
  );
}
