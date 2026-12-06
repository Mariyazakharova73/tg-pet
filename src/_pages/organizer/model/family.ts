export type LocalFamily = {
  name: string;
  yourName: string;
  members: string[];
};

export const demoFamily: LocalFamily = {
  name: "Семья Соколовых",
  yourName: "Катя",
  members: ["Алексей", "Маша", "Петя"],
};

export function isLocalFamily(value: unknown): value is LocalFamily {
  if (typeof value !== "object" || value === null) return false;
  if (!("name" in value) || !("yourName" in value) || !("members" in value)) return false;
  return typeof value.name === "string" && value.name.trim() !== ""
    && typeof value.yourName === "string" && value.yourName.trim() !== ""
    && Array.isArray(value.members)
    && value.members.every((member: unknown) => typeof member === "string" && member.trim() !== "");
}
