import { Sparkles, Tv } from "lucide-react";
import { SidebarFamilyMembers } from "./SidebarFamilyMembers";
import { SidebarNavigation, type SidebarNavigationProps } from "./SidebarNavigation";

type Props = SidebarNavigationProps & {
  familyName: string;
  memberNames: string[];
  onSettings: () => void;
};

export function OrganizerSidebar({ active, counts, onSelect, familyName, memberNames, onSettings }: Props) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark"><Sparkles size={18} strokeWidth={2.5} /></div>
        <div>
          <p className="brand-name">вместе</p>
          <p className="brand-caption">семейный органайзер</p>
        </div>
      </div>
      <div className="family-switcher">
        <div className="family-avatar">{familyName[0]?.toLocaleUpperCase("ru-RU")}</div>
        <div className="family-copy"><strong>{familyName}</strong><span>Участники · {memberNames.length}</span></div>
      </div>
      <SidebarNavigation active={active} counts={counts} onSelect={onSelect} />
      <SidebarFamilyMembers names={memberNames} onSettings={onSettings}>
        <button
          type="button"
          className="profile-link"
          aria-current={active === "series" ? "page" : undefined}
          onClick={() => onSelect("series")}
        >
          <Tv size={17} /> Сериалы
        </button>
      </SidebarFamilyMembers>
    </aside>
  );
}
