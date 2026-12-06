import { UserRound } from "lucide-react";

const colors = ["coral", "blue", "yellow"] as const;

export function SidebarFamilyMembers({ names, onSettings }: { names: string[]; onSettings: () => void }) {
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
      <button type="button" className="profile-link" onClick={onSettings}>
        <UserRound size={17} /> Настройки семьи
      </button>
    </div>
  );
}
