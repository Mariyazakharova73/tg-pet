import type { RecordVisibility } from "../model/record-visibility";

export function VisibilityLabel({ visibility }: { visibility: RecordVisibility }) {
  return (
    <span className={`visibility-label ${visibility}`}>
      {visibility === "personal" ? "Личное" : "Общее"}
    </span>
  );
}
