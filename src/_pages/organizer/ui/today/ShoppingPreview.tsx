import { ChevronRight, CirclePlus } from "lucide-react";
import { ShoppingRow, type ShoppingItem } from "@/entities/shopping-item";

type Props = {
  items: ShoppingItem[];
  openCount: number;
  onOpen: () => void;
  onAdd: () => void;
  onToggle: (id: ShoppingItem["id"]) => void;
};

export function ShoppingPreview({ items, openCount, onOpen, onAdd, onToggle }: Props) {
  return (
    <section className="panel shopping-panel">
      <div className="panel-head">
        <div>
          <p className="panel-kicker">Осталось купить</p>
          <h3>Покупки <span className="count-pill">{openCount}</span></h3>
        </div>
        <button onClick={onOpen} className="text-button">
          Открыть <ChevronRight size={15} />
        </button>
      </div>
      <div className="shopping-preview">
        {items.length === 0 && <p className="empty-message">Покупок в списке нет.</p>}
        {items.slice(0, 3).map((item) => <ShoppingRow key={item.id} item={item} onToggle={() => onToggle(item.id)} />)}
      </div>
      <button className="add-line" onClick={onAdd}>
        <CirclePlus size={16} /> Добавить покупку
      </button>
    </section>
  );
}
