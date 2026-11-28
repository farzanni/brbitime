"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  ariaLabel?: string;
  closeOnBackdrop?: boolean;
  maxWidthClass?: string;
  children: ReactNode;
}

/**
 * Accessible native top-layer modal dialog wrapper.
 * Uses showModal() for built-in inertness, focus return, and Esc dismissal,
 * plus closedby="any" with pointerdown/up fallback for browsers without closedBy.
 */
export default function ModalDialog({
  open,
  onClose,
  labelledBy,
  ariaLabel,
  closeOnBackdrop = true,
  maxWidthClass = "max-w-md",
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const closedByProps: Record<string, string> = {
    closedby: closeOnBackdrop ? "any" : "closerequest",
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      aria-label={ariaLabel}
      {...closedByProps}
      onClose={(e) => {
        if (e.currentTarget === e.target) {
          onClose();
        }
      }}
      onPointerDown={(e) => {
        if (!closeOnBackdrop || "closedBy" in HTMLDialogElement.prototype) return;
        pressedOutsideRef.current = isOutside(e, e.currentTarget);
      }}
      onPointerUp={(e) => {
        if (!closeOnBackdrop || "closedBy" in HTMLDialogElement.prototype) return;
        if (pressedOutsideRef.current && isOutside(e, e.currentTarget)) {
          e.currentTarget.close();
        }
        pressedOutsideRef.current = false;
      }}
      className={`modal-panel m-auto w-[calc(100%-2rem)] ${maxWidthClass} bg-transparent p-0 border-0 text-white overflow-visible`}
    >
      {children}
    </dialog>
  );
}
