"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export type ModalMotion = {
  closing: boolean;
  onClosed: () => void;
};

type Props = {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  onClose: () => void;
  motion: ModalMotion;
};

export function ModalDialog({ title, icon, children, onClose, motion: { closing, onClosed } }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    if (!closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onClosed();
      return;
    }
    // Let the form close even if the WebView does not deliver animationend.
    const timer = window.setTimeout(onClosed, 240);
    return () => window.clearTimeout(timer);
  }, [closing, onClosed]);

  return (
    <dialog
      ref={ref}
      className="modal organizer-dialog"
      data-closing={closing || undefined}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!closing) onClose();
      }}
      onAnimationEnd={(event) => {
        if (closing && event.target === event.currentTarget && event.animationName === "organizer-dialog-exit") onClosed();
      }}
    >
      <div inert={closing}>
        <button type="button" className="modal-close" aria-label="Закрыть" onClick={onClose}><X size={18} /></button>
        {icon && <div className="modal-icon">{icon}</div>}
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
