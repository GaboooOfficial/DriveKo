import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  title: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
};

/** A pop-up that keeps focus inside it. Esc closes it. The children show the title. */
export default function Dialog({ title, className, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={className}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
