import { queryOptions, useQuery } from "@tanstack/react-query";

import { withQueryTimeout } from "@/shared/api";

import { fetchDashboardData } from "../api/dashboard";

export const dashboardQueryOptions = queryOptions({
  queryKey: ["dashboard"],
  queryFn: ({ signal }) => withQueryTimeout(fetchDashboardData, undefined, signal),
});

export function useDashboard() {
  return useQuery(dashboardQueryOptions);
}
