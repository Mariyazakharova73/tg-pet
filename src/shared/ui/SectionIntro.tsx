import type { ReactNode } from "react";

type Props = {
  title: string;
  action: ReactNode;
};

export function SectionIntro({ title, action }: Props) {
  return (
    <header className="page-intro">
      <h1>{title}</h1>
      {action}
    </header>
  );
}
