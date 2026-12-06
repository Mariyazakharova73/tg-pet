import { formatToday } from "@/shared/lib/local-date";

export function OrganizerHeader({ heading, name }: { heading: string; name: string }) {
  return (
    <header className="topbar">
      <div>
        <p className="eyebrow">{formatToday()}</p>
        <h1>{heading}</h1>
      </div>
      <div className="top-actions">
        <div className="user-avatar">{name[0]?.toLocaleUpperCase("ru-RU")}</div>
      </div>
    </header>
  );
}
