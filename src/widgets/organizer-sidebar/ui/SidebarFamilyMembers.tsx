import { UserRound } from "lucide-react";
import type { ReactNode } from "react";

const colors = ["coral", "blue", "yellow"] as const;

export function SidebarFamilyMembers({ names, onSettings, children }: {
  names: string[];
  onSettings: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="sidebar-bottom">
      <div className="mini-people">
        {names.slice(0, 5).map((name, index) => (
          <div className={`mini-avatar ${colors[index % colors.length]}`} key={name} title={name}>
            {name[0]?.toLocaleUpperCase("ru-RU")}
          </div>
        ))}
        {names.length > 5 && <div className="mini-avatar add">+{names.length - 5}</div>}
      </div>
      <div className="sidebar-secondary">
        {children}
        <button type="button" className="profile-link" onClick={onSettings}>
          <UserRound size={17} /> Настройки семьи
        </button>
      </div>
    </div>
  );
}
