import { CirclePlus } from "lucide-react";
import type { Series } from "@/entities/series";
import { Button, CheckableRow, RecordActions, SectionIntro } from "@/shared/ui";

type Props = {
  series: Series[];
  onSetWatched: (id: number, watched: boolean) => void;
  onAdd: () => void;
  onEdit: (entry: Series) => void;
  onRemove: (entry: Series) => void;
};

export function SeriesSection({ series, onSetWatched, onAdd, onEdit, onRemove }: Props) {
  const pending = series.filter((entry) => !entry.watched);
  const watched = series.filter((entry) => entry.watched);

  function renderEntry(entry: Series) {
    return (
      <div className="editable-row" key={entry.id}>
        <CheckableRow
          title={entry.title}
          details={entry.watched ? "Вернуть к просмотру" : "Отметить просмотренным"}
          checked={entry.watched}
          onToggle={() => onSetWatched(entry.id, !entry.watched)}
        />
        <RecordActions title={entry.title} onEdit={() => onEdit(entry)} onRemove={() => onRemove(entry)} />
      </div>
    );
  }

  return (
    <div className="page-section">
      <SectionIntro title="Сериалы" action={<Button onClick={onAdd}><CirclePlus size={17} /> Добавить сериал</Button>} />
      <div className="task-groups">
        <section className="task-group">
          <h2>К просмотру</h2>
          <div className="full-panel">
            {pending.length ? pending.map(renderEntry) : <p className="empty-message">Список к просмотру пуст.</p>}
          </div>
        </section>
        {watched.length > 0 && (
          <details className="full-panel completed-tasks">
            <summary>Просмотрено ({watched.length})</summary>
            {watched.map(renderEntry)}
          </details>
        )}
      </div>
    </div>
  );
}
