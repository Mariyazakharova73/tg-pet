import { isRecordVisibility, type RecordVisibility } from "../model/record-visibility";

type Props = {
  value: RecordVisibility;
  onChange: (value: RecordVisibility) => void;
};

export function VisibilityField({ value, onChange }: Props) {
  return (
    <label className="organizer-field">
      Тип записи
      <select value={value} onChange={(event) => {
        const selected = event.target.value;
        if (isRecordVisibility(selected)) onChange(selected);
      }}>
        <option value="family">Общее</option>
        <option value="personal">Личное</option>
      </select>
    </label>
  );
}
