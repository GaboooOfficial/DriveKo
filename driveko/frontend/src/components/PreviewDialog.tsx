import { useEffect, useState } from "react";
import { errorMessage, getViewUrl, type StoredFile } from "../api";
import {
  fileColor,
  fileLabel,
  formatDate,
  formatSize,
  previewOf,
} from "../format";
import Dialog from "./Dialog";
import Icon from "./Icon";
import { DocumentPicture } from "./Pictures";

type Props = {
  file: StoredFile;
  onClose: () => void;
  onRename: () => void;
  onDownload: () => void;
};

export default function PreviewDialog({
  file,
  onClose,
  onRename,
  onDownload,
}: Props) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(false); // The browser can't show this kind of file.
  const preview = failed ? "none" : previewOf(file);

  useEffect(() => {
    if (previewOf(file) === "none") return;
    let open = true;
    getViewUrl(file.id).then(
      (link) => open && setUrl(link),
      (reason) => open && setError(errorMessage(reason)),
    );
    return () => {
      open = false;
    };
  }, [file]);

  const fail = () => setFailed(true);

  return (
    <Dialog title={file.fileName} className="preview" onClose={onClose}>
      <div className="preview-head">
        <h2 className="wrap">{file.fileName}</h2>
        <button className="icon-button" aria-label="Close" onClick={onClose}>
          <Icon name="close" size={22} />
        </button>
      </div>

      <div className={`preview-body ${preview}`}>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {preview === "none" && (
          <div className={`no-preview ${fileColor(file)}`}>
            <DocumentPicture label={fileLabel(file.fileName)} />
            <p>
              This kind of file can't be shown here. Download it to open it.
            </p>
          </div>
        )}
        {preview !== "none" && !url && !error && <p>Opening…</p>}
        {url && preview === "image" && (
          <img src={url} alt={file.fileName} onError={fail} />
        )}
        {url && preview === "video" && (
          <video src={url} controls autoPlay onError={fail} />
        )}
        {url && preview === "audio" && (
          <audio src={url} controls autoPlay onError={fail} />
        )}
        {url && preview === "pdf" && <iframe src={url} title={file.fileName} />}
        {url && preview === "text" && (
          <iframe src={url} title={file.fileName} sandbox="" />
        )}
      </div>

      <div className="preview-foot">
        <span className="muted">
          {formatSize(file.sizeBytes)}, added{" "}
          {formatDate(file.createdAt).replace(/^(Today|Yesterday)$/, (day) =>
            day.toLowerCase(),
          )}
        </span>
        {url && preview !== "none" && (
          <a href={url} target="_blank" rel="noreferrer">
            Open in a new tab
          </a>
        )}
        <button onClick={onRename}>
          <Icon name="rename" size={18} />
          Rename
        </button>
        <button className="primary" onClick={onDownload}>
          <Icon name="download" size={18} />
          Download
        </button>
      </div>
    </Dialog>
  );
}
