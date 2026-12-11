import { CheckableRow } from "@/shared/ui";
import type { ShoppingItem } from "../model/types";

type Props = {
  item: ShoppingItem;
  onToggle: () => void;
};

export function ShoppingRow({ item, onToggle }: Props) {
  return <CheckableRow title={item.title} details={item.meta} checked={item.done} onToggle={onToggle} className="shopping-row" />;
}
