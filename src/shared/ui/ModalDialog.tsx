"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

type Props = {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  onClose: () => void;
};

export function ModalDialog({ title, icon, children, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal organizer-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <button type="button" className="modal-close" aria-label="Закрыть" onClick={onClose}><X size={18} /></button>
      {icon && <div className="modal-icon">{icon}</div>}
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}
