import { ChevronRight, CirclePlus, ListChecks, ShoppingBasket, Stethoscope } from "lucide-react";
import type { QuickAddKind } from "@/features/quick-add";

type Props = {
  onAdd: (kind: QuickAddKind) => void;
  onAppointments: () => void;
};

export function TodayQuickActions({ onAdd, onAppointments }: Props) {
  return (
    <div className="quick-actions">
      <button onClick={() => onAdd("shopping")}>
        <span className="quick-icon shopping-icon"><ShoppingBasket size={19} /></span>
          <span><strong>Добавить покупку</strong></span>
          <CirclePlus size={18} className="quick-mic" />
      </button>
      <button onClick={() => onAdd("task")}>
        <span className="quick-icon task-icon"><ListChecks size={19} /></span>
        <span><strong>Новое дело</strong><small>Выбрать ответственного</small></span>
        <CirclePlus size={18} className="quick-mic" />
      </button>
      <button onClick={onAppointments}>
        <span className="quick-icon appointment-icon"><Stethoscope size={19} /></span>
          <span><strong>Добавить приём</strong><small>Уже запланированный визит</small></span>
        <ChevronRight size={18} className="quick-mic" />
      </button>
    </div>
  );
}
