import { useCallback, useEffect, useRef, useState } from "react";
import {
  errorMessage,
  getFileUrl,
  listFiles,
  logout,
  type StoredFile,
} from "../api";
import { useUser } from "../auth";
import DeleteDialog from "../components/DeleteDialog";
import FileItem, { type FileAction } from "../components/FileItem";
import Icon from "../components/Icon";
import Logo from "../components/Logo";
import { FolderPicture } from "../components/Pictures";
import PreviewDialog from "../components/PreviewDialog";
import RenameDialog from "../components/RenameDialog";
import { categoryOf, formatSize, type Category } from "../format";
import { readDrop, useUploads } from "../useUploads";

const filters: { id: "all" | Category; label: string }[] = [
  { id: "all", label: "All files" },
  { id: "photos", label: "Photos" },
  { id: "documents", label: "Documents" },
  { id: "videos", label: "Videos" },
  { id: "other", label: "Other" },
];

const sorts = {
  newest: (a: StoredFile, b: StoredFile) =>
    b.createdAt.localeCompare(a.createdAt),
  name: (a: StoredFile, b: StoredFile) =>
    a.fileName.localeCompare(b.fileName, undefined, { numeric: true }),
  largest: (a: StoredFile, b: StoredFile) => b.sizeBytes - a.sizeBytes,
};

type Popup = { action: "open" | "rename" | "delete"; file: StoredFile };

export default function FilesPage() {
  const user = useUser()!;
  const [files, setFiles] = useState<StoredFile[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | Category>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<keyof typeof sorts>("newest");
  const [view, setView] = useState(() =>
    localStorage.getItem("view") === "list" ? "list" : "grid",
  );
  const [popup, setPopup] = useState<Popup | null>(null);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState("");
  const picker = useRef<HTMLInputElement>(null);

  const { uploads, add, dismiss } = useUploads((file) => {
    setFiles((all) => [file, ...(all ?? [])]);
    setMessage(`${file.fileName} is uploaded`);
  });

  const load = useCallback(() => {
    listFiles().then(setFiles, (reason) => setError(errorMessage(reason)));
  }, []);

  useEffect(load, [load]);

  // The short message at the bottom goes away by itself.
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  async function download(file: StoredFile) {
    setError("");
    setPopup(null);
    try {
      window.location.assign(await getFileUrl(file.id, true));
      setMessage(`Downloading ${file.fileName}`);
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  function onAction(action: FileAction, file: StoredFile) {
    if (action === "download") download(file);
    else setPopup({ action, file });
  }

  async function onLogout() {
    setError("");
    try {
      await logout();
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  function changeView(next: "grid" | "list") {
    localStorage.setItem("view", next);
    setView(next);
  }

  const words = search.trim().toLowerCase();
  const shown = (files ?? [])
    .filter((file) => filter === "all" || categoryOf(file) === filter)
    .filter((file) => file.fileName.toLowerCase().includes(words))
    .sort(sorts[sort]);
  const isNew = files?.length === 0;
  const choose = () => picker.current?.click();

  return (
    <div
      className="app"
      // A drop anywhere on the page uploads, so a near miss doesn't open the file instead.
      onDragOver={(event) => {
        event.preventDefault();
        if (event.dataTransfer.types.includes("Files")) setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const { files: dropped, folders } = readDrop(event.dataTransfer);
        add(dropped, folders);
      }}
    >
      <title>My files - DriveKo</title>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          add(Array.from(event.target.files ?? []));
          event.target.value = ""; // Lets the user pick the same file again.
        }}
      />

      <header className="top">
        <Logo />
        {files && !isNew && (
          <div className="search">
            <Icon name="search" />
            <input
              type="search"
              aria-label="Search your files"
              placeholder="Search your files"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        )}
        <div className="account">
          <span className="avatar" aria-hidden="true">
            {(user.firstName.charAt(0) + user.lastName.charAt(0)).toUpperCase()}
          </span>
          <span className="account-name">
            {user.firstName} {user.lastName}
          </span>
          <button onClick={onLogout}>Log out</button>
        </div>
      </header>

      <div className="body">
        {files && !isNew && (
          <nav className="filters" aria-label="File types">
            {filters.map(({ id, label }) => (
              <button
                key={id}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                <span>{label}</span>
                <span className="count">
                  {
                    files.filter(
                      (file) => id === "all" || categoryOf(file) === id,
                    ).length
                  }
                </span>
              </button>
            ))}
            <p className="used">
              {files.length === 1 ? "1 file" : `${files.length} files`},{" "}
              {formatSize(files.reduce((sum, file) => sum + file.sizeBytes, 0))}{" "}
              used
            </p>
          </nav>
        )}

        <main className={isNew ? "files welcome" : "files"}>
          {isNew && (
            <div>
              <h1>Welcome, {user.firstName}</h1>
              <p className="muted">Add your first file to get started.</p>
            </div>
          )}

          {files && (
            <div className={dragging ? "drop dragging" : "drop"}>
              <FolderPicture width={isNew ? 128 : 64} />
              <div className="drop-text">
                <strong>Drop files here to upload</strong>
                <p>Photos, videos, documents and more, up to 100 MB each</p>
              </div>
              <button className="primary" onClick={choose}>
                <Icon name="upload" />
                Choose files
              </button>
            </div>
          )}

          {error && (
            <p className="form-error" role="alert">
              {error}{" "}
              {!files && (
                <button
                  className="link"
                  onClick={() => {
                    setError("");
                    load();
                  }}
                >
                  Try again
                </button>
              )}
            </p>
          )}

          {uploads.length > 0 && (
            <ul className="uploads" aria-label="Uploads">
              {uploads.map((upload) => (
                <li key={upload.id}>
                  <strong className="wrap">{upload.name}</strong>
                  {upload.error ? (
                    <>
                      <span className="field-error" role="alert">
                        {upload.error}
                      </span>
                      <button
                        className="link"
                        onClick={() => dismiss(upload.id)}
                      >
                        Dismiss
                      </button>
                    </>
                  ) : (
                    <>
                      <span>{upload.percent}%</span>
                      <progress
                        max={100}
                        value={upload.percent}
                        aria-label={`Uploading ${upload.name}`}
                      />
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          {!files && !error && <p>Loading your files…</p>}

          {isNew && (
            <ul className="tips">
              <li>
                <span>
                  <Icon name="open" size={24} />
                </span>
                <strong>Open your files</strong>Click one to see it big
              </li>
              <li>
                <span>
                  <Icon name="download" size={24} />
                </span>
                <strong>Download anytime</strong>On your laptop or phone
              </li>
              <li>
                <span>
                  <Icon name="lock" size={24} />
                </span>
                <strong>Only you can see it</strong>Your files stay in your
                account
              </li>
            </ul>
          )}

          {files && !isNew && (
            <div className="files-head">
              <h1>{filters.find(({ id }) => id === filter)!.label}</h1>
              <select
                aria-label="Sort files"
                value={sort}
                onChange={(event) =>
                  setSort(event.target.value as keyof typeof sorts)
                }
              >
                <option value="newest">Newest first</option>
                <option value="name">Name, A to Z</option>
                <option value="largest">Largest first</option>
              </select>
              <div className="view-buttons">
                <button
                  className="icon-button"
                  aria-label="Show as pictures"
                  aria-pressed={view === "grid"}
                  onClick={() => changeView("grid")}
                >
                  <Icon name="grid" />
                </button>
                <button
                  className="icon-button"
                  aria-label="Show as a list"
                  aria-pressed={view === "list"}
                  onClick={() => changeView("list")}
                >
                  <Icon name="list" />
                </button>
              </div>
            </div>
          )}

          {shown.length > 0 && (
            <ul className={`file-list ${view}`}>
              {shown.map((file) => (
                <FileItem
                  key={file.id}
                  file={file}
                  onAction={(action) => onAction(action, file)}
                />
              ))}
            </ul>
          )}

          {files && !isNew && shown.length === 0 && (
            <div className="no-match">
              <h2>{words ? "No files match" : "Nothing here yet"}</h2>
              <p className="muted">
                {words
                  ? "Try another word, or show all your files."
                  : "Files of this kind will show up here."}
              </p>
              <button
                onClick={() => {
                  setSearch("");
                  setFilter("all");
                }}
              >
                Show all files
              </button>
            </div>
          )}
        </main>
      </div>

      {files && !isNew && (
        <div className="upload-bar">
          <button className="primary" onClick={choose}>
            <Icon name="upload" size={22} />
            Upload files
          </button>
        </div>
      )}

      <div className="message" role="status">
        {message && (
          <p>
            <Icon name="done" />
            <span className="wrap">{message}</span>
          </p>
        )}
      </div>

      {popup?.action === "open" && (
        <PreviewDialog
          file={popup.file}
          onClose={() => setPopup(null)}
          onRename={() => setPopup({ action: "rename", file: popup.file })}
          onDownload={() => download(popup.file)}
        />
      )}
      {popup?.action === "rename" && (
        <RenameDialog
          file={popup.file}
          onClose={() => setPopup(null)}
          onRenamed={(renamed) => {
            setFiles(
              (all) =>
                all?.map((file) => (file.id === renamed.id ? renamed : file)) ??
                null,
            );
            setPopup(null);
            setMessage("File renamed");
          }}
        />
      )}
      {popup?.action === "delete" && (
        <DeleteDialog
          file={popup.file}
          onClose={() => setPopup(null)}
          onDeleted={() => {
            setFiles(
              (all) => all?.filter((file) => file.id !== popup.file.id) ?? null,
            );
            setPopup(null);
            setMessage("File deleted");
          }}
        />
      )}
    </div>
  );
}
