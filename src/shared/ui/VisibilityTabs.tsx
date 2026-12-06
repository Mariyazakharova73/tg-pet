import { useId, type KeyboardEvent, type ReactNode } from "react";
import type { RecordVisibility } from "../model/record-visibility";

const tabs = [
  { value: "family", label: "Общие" },
  { value: "personal", label: "Мои" },
] as const;

type Props = {
  value: RecordVisibility;
  onChange: (value: RecordVisibility) => void;
  children: ReactNode;
};

export function VisibilityTabs({ value, onChange, children }: Props) {
  const id = useId();

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    let target: RecordVisibility;
    switch (event.key) {
      case "Home":
        target = tabs[0].value;
        break;
      case "End":
        target = tabs[1].value;
        break;
      case "ArrowLeft":
      case "ArrowRight":
        target = value === "personal" ? "family" : "personal";
        break;
      default:
        return;
    }

    event.preventDefault();
    onChange(target);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-visibility="${target}"]`)?.focus();
  }

  return (
    <>
      <div className="visibility-tabs" role="tablist" aria-label="Тип записи" onKeyDown={onKeyDown}>
        {tabs.map((tab) => (
          <button
            key={tab.value}
            id={`${id}-${tab.value}-tab`}
            type="button"
            role="tab"
            aria-selected={value === tab.value}
            aria-controls={`${id}-${tab.value}-panel`}
            tabIndex={value === tab.value ? 0 : -1}
            data-visibility={tab.value}
            onClick={() => onChange(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.value}
          id={`${id}-${tab.value}-panel`}
          role="tabpanel"
          aria-labelledby={`${id}-${tab.value}-tab`}
          hidden={value !== tab.value}
          tabIndex={0}
        >
          {value === tab.value && children}
        </div>
      ))}
    </>
  );
}
