import { Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  title: string;
  onEdit: () => void;
  onRemove: () => void;
  children?: ReactNode;
};

export function RecordActions({ title, onEdit, onRemove, children }: Props) {
  return (
    <div className="record-actions">
      {children}
      <button type="button" aria-label={`Редактировать «${title}»`} title="Редактировать" onClick={onEdit}>
        <Pencil size={16} />
      </button>
      <button type="button" aria-label={`Удалить «${title}»`} title="Удалить" onClick={onRemove}>
        <Trash2 size={16} />
      </button>
    </div>
  );
}
