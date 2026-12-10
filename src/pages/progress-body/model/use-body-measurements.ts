import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { withQueryTimeout } from "@/shared/api";
import { useAuth } from "@/shared/auth";

import {
  deleteBodyMeasurement,
  fetchBodyMeasurements,
  saveBodyMeasurement,
} from "../api/body-measurements";
import type { BodyMeasurementPayload } from "../model/measurements";

const BODY_MEASUREMENTS_KEY = ["bodyMeasurements"] as const;

export const bodyMeasurementsQueryOptions = queryOptions({
  queryKey: BODY_MEASUREMENTS_KEY,
  queryFn: ({ signal }) => withQueryTimeout(fetchBodyMeasurements, undefined, signal),
  staleTime: 60_000,
});

export function useBodyMeasurements() {
  return useQuery(bodyMeasurementsQueryOptions);
}

export function useSaveBodyMeasurement() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      payload,
      targetId,
    }: {
      payload: BodyMeasurementPayload;
      targetId: string | null;
    }) => {
      if (!user) throw new Error("Увійди в акаунт, щоб зберегти замір.");
      return saveBodyMeasurement(user.id, payload, targetId);
    },
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({ queryKey: BODY_MEASUREMENTS_KEY });
      toast.success(variables.targetId ? "Замір оновлено" : "Замір збережено");
    },
    onError: (error) => {
      toast.error("Не вдалося зберегти замір", { description: error.message });
    },
  });
}

export function useDeleteBodyMeasurement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteBodyMeasurement(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: BODY_MEASUREMENTS_KEY });
      toast.success("Замір видалено");
    },
    onError: (error) => {
      toast.error("Не вдалося видалити замір", { description: error.message });
    },
  });
}
