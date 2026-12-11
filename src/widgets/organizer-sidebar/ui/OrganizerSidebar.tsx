import Image from "next/image";
import { Tv } from "lucide-react";
import familyAvatar from "../../../../telegram-bot-avatar.png";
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
      <button
        type="button"
        className="sidebar-home"
        aria-label="Перейти на главную"
        title="Перейти на главную"
        onClick={() => onSelect("today")}
      >
        <Image src={familyAvatar} alt="" width={36} height={36} />
      </button>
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
