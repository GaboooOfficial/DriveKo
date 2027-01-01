import { useEffect, useRef, useState } from "react";
import type { StoredFile } from "../api";
import { formatDate, formatSize } from "../format";
import Icon, { type IconName } from "./Icon";
import Thumbnail from "./Thumbnail";

export type FileAction = "open" | "download" | "rename" | "delete";

const actions: { action: FileAction; label: string; icon: IconName }[] = [
  { action: "open", label: "Open", icon: "open" },
  { action: "download", label: "Download", icon: "download" },
  { action: "rename", label: "Rename", icon: "rename" },
  { action: "delete", label: "Delete", icon: "delete" },
];

/** One file, shown as a card or a row, with its menu. */
export default function FileItem({
  file,
  onAction,
}: {
  file: StoredFile;
  onAction: (action: FileAction) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const item = useRef<HTMLLIElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);

  // Closes the menu after a click anywhere else, or Esc.
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!item.current?.contains(target) || !target.closest(".menu, .more"))
        setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      moreButton.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  return (
    <li ref={item} className={menuOpen ? "file menu-open" : "file"}>
      <Thumbnail file={file} />
      <div className="file-text">
        {/* The button covers the whole card, so a click anywhere on it opens the file. */}
        <button
          className="file-name"
          title={file.fileName}
          onClick={() => onAction("open")}
        >
          {file.fileName}
        </button>
        <span className="file-size">{formatSize(file.sizeBytes)}</span>
        <span className="file-date">{formatDate(file.createdAt)}</span>
      </div>
      <button
        ref={moreButton}
        className="icon-button more"
        aria-label={`More for ${file.fileName}`}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <Icon name="more" size={24} />
      </button>
      {menuOpen && (
        <div className="menu">
          {actions.map(({ action, label, icon }) => (
            <button
              key={action}
              className={action}
              onClick={() => {
                setMenuOpen(false);
                onAction(action);
              }}
            >
              <Icon name={icon} size={18} />
              {label}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}
