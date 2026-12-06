import { CirclePlus } from "lucide-react";
import { ShoppingRow, type ShoppingItem } from "@/entities/shopping-item";
import { Button, RecordActions, SectionIntro } from "@/shared/ui";

type Props = {
  items: ShoppingItem[];
  onToggle: (id: ShoppingItem["id"]) => void;
  onAdd: () => void;
  onEdit: (item: ShoppingItem) => void;
  onRemove: (item: ShoppingItem) => void;
};

export function ShoppingSection({ items, onToggle, onAdd, onEdit, onRemove }: Props) {
  const sorted = [...items].sort((a, b) => Number(a.done) - Number(b.done));
  return (
    <div className="page-section">
      <SectionIntro
        eyebrow="Общий список семьи"
        title="Что купить"
        description="Отметьте купленное, чтобы видеть, что осталось."
        action={<Button onClick={onAdd}><CirclePlus size={17} /> Добавить</Button>}
      />
      <div className="full-panel">
        {sorted.length === 0 && <p className="empty-message">Список покупок пуст.</p>}
        {sorted.map((item) => (
          <div className="editable-row" key={item.id}>
            <ShoppingRow item={item} onToggle={() => onToggle(item.id)} />
            <RecordActions title={item.title} onEdit={() => onEdit(item)} onRemove={() => onRemove(item)} />
          </div>
        ))}
      </div>
    </div>
  );
}
