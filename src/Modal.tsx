import { useEffect, useRef, type ReactNode } from "react";
export function Modal({
  title,
  onClose,
  children,
  busy = false,
  feedback,
  variant,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
  feedback?: string;
  variant?: "guide";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      queueMicrotask(() => {
        if (!dialog?.isConnected && returnFocus.current?.isConnected) returnFocus.current.focus();
      });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal${variant ? ` modal-${variant}` : ""}`}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      aria-label={title}
    >
      <div className="modal-body">
        <div className="toolbar">
          <h2>{title}</h2>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="닫기"
          >
            ×
          </button>
        </div>
        {feedback && (
          <p className="notice" role="alert">
            {feedback}
          </p>
        )}
        {children}
      </div>
    </dialog>
  );
}
