import { supabase } from "@/shared/api";

import type { BodyMeasurement, BodyMeasurementPayload } from "../model/measurements";

const COLUMNS =
  "id, user_id, measured_at, body_weight, body_fat, chest, waist, hips, arms, legs, notes, created_at, updated_at";
const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

export async function fetchBodyMeasurements(signal?: AbortSignal): Promise<BodyMeasurement[]> {
  const rows: BodyMeasurement[] = [];

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    let query = supabase
      .from("body_measurements")
      .select(COLUMNS)
      .order("measured_at", { ascending: false })
      .range(from, to);
    if (signal) query = query.abortSignal(signal);

    const { data, error } = await query;
    if (error) throw error;
    if (!data || data.length === 0) break;

    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }

  return rows;
}

export async function saveBodyMeasurement(
  userId: string,
  payload: BodyMeasurementPayload,
  targetId: string | null
): Promise<BodyMeasurement> {
  const query = targetId
    ? supabase.from("body_measurements").update(payload).eq("id", targetId).select(COLUMNS).single()
    : supabase
        .from("body_measurements")
        .insert({ ...payload, user_id: userId })
        .select(COLUMNS)
        .single();

  const { data, error } = await query;
  if (error) {
    if (error.code === "23505") {
      throw new Error("За цю дату вже є замір. Онови сторінку та відредагуй його.");
    }
    throw error;
  }

  return data;
}

export async function deleteBodyMeasurement(id: string): Promise<void> {
  const { error } = await supabase.from("body_measurements").delete().eq("id", id);
  if (error) throw error;
}
