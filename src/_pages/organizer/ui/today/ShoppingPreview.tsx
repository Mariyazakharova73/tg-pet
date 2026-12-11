import { ChevronRight } from "lucide-react";
import { ShoppingRow, type ShoppingItem } from "@/entities/shopping-item";

type Props = {
  items: ShoppingItem[];
  onOpen: () => void;
  onToggle: (id: ShoppingItem["id"]) => void;
};

export function ShoppingPreview({ items, onOpen, onToggle }: Props) {
  return (
    <section className="panel shopping-panel">
      <div className="panel-head">
        <div>
          <p className="panel-kicker">Осталось купить</p>
          <h3>Покупки <span className="count-pill">{items.length}</span></h3>
        </div>
        <button onClick={onOpen} className="text-button">
          Открыть <ChevronRight size={15} />
        </button>
      </div>
      <div className="shopping-preview">
        {items.slice(0, 3).map((item) => <ShoppingRow key={item.id} item={item} onToggle={() => onToggle(item.id)} />)}
      </div>
    </section>
  );
}
