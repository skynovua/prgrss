export interface ProgramsSearch {
  fromWorkout?: string;
  create?: true;
  edit?: string;
}

export interface ProgramDetailSearch {
  from?: "dashboard";
  edit?: true;
}

function readNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

export function validateProgramsSearch(search: Record<string, unknown>): ProgramsSearch {
  const fromWorkout = readNonEmptyString(search.fromWorkout);
  if (fromWorkout) return { fromWorkout };

  const edit = readNonEmptyString(search.edit);
  if (edit) return { edit };

  return search.create === true || search.create === "true" ? { create: true } : {};
}

export function validateProgramDetailSearch(search: Record<string, unknown>): ProgramDetailSearch {
  return {
    from: search.from === "dashboard" ? "dashboard" : undefined,
    edit: search.edit === true || search.edit === "true" ? true : undefined,
  };
}
