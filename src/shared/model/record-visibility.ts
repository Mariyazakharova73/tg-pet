export type RecordVisibility = "personal" | "family";

export function isRecordVisibility(value: unknown): value is RecordVisibility {
  return value === "personal" || value === "family";
}
