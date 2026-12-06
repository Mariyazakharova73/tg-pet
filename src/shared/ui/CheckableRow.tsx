import { Check, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  title: string;
  details: ReactNode;
  checked: boolean;
  onToggle: () => void;
  className?: string;
  indicatorClassName?: string;
};

export function CheckableRow({ title, details, checked, onToggle, className, indicatorClassName }: Props) {
  const rowClasses = ["list-row", className, checked && "done"].filter(Boolean).join(" ");
  const indicatorClasses = indicatorClassName ? `check-box ${indicatorClassName}` : "check-box";

  return (
    <button type="button" className={rowClasses} onClick={onToggle} aria-pressed={checked}>
      <span className={indicatorClasses}>{checked && <Check size={14} />}</span>
      <span className="row-main">
        <strong>{title}</strong>
        <small>{details}</small>
      </span>
      <ChevronRight size={16} className="row-arrow" />
    </button>
  );
}
