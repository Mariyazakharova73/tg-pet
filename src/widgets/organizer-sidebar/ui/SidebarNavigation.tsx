import { CalendarDays, ListChecks, ShoppingBasket, Stethoscope } from "lucide-react";

const tabs = [
  { id: "today", label: "Сегодня", icon: CalendarDays },
  { id: "shopping", label: "Покупки", icon: ShoppingBasket },
  { id: "tasks", label: "Дела", icon: ListChecks },
  { id: "appointments", label: "Приёмы", icon: Stethoscope },
] as const;

type MainTab = (typeof tabs)[number]["id"];
export type OrganizerTab = MainTab | "series";

export type SidebarNavigationProps = {
  active: OrganizerTab;
  counts: Record<MainTab, number>;
  onSelect: (tab: OrganizerTab) => void;
};

export function SidebarNavigation({ active, counts, onSelect }: SidebarNavigationProps) {
  return (
    <nav className="nav">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          className={active === id ? "nav-item active" : "nav-item"}
          onClick={() => onSelect(id)}
        >
          <Icon size={19} /><span>{label}</span><em>{counts[id]}</em>
        </button>
      ))}
    </nav>
  );
}
