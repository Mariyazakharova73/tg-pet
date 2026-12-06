import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import { Button, ModalDialog } from "@/shared/ui";

type Props = {
  title: string;
  onRemove: () => void | Promise<void>;
  onClose: () => void;
};

export function RemoveRecordDialog({ title, onRemove, onClose }: Props) {
  const removing = useAsyncAction();
  return (
    <ModalDialog title="Удалить запись?" onClose={() => removing.close(onClose)}>
      <p className="remove-record-name">{title}</p>
      {removing.error && <p className="form-error" role="alert">{removing.error}</p>}
      <div className="modal-actions">
        <Button autoFocus variant="secondary" disabled={removing.pending} onClick={onClose}>Отмена</Button>
        <Button className="danger-button" disabled={removing.pending} onClick={() => void removing.run(onRemove)}>Удалить</Button>
      </div>
    </ModalDialog>
  );
}
