import { useEffect, useRef, useState } from "react";
import { getViewUrl, type StoredFile } from "../api";
import { fileColor, fileLabel } from "../format";
import { DocumentPicture } from "./Pictures";

const MAX_PHOTO_SIZE = 10 * 1024 * 1024; // Bigger photos would make the page slow.

/** A small version of a photo, or a drawing with the file's ending for anything else. */
export default function Thumbnail({ file }: { file: StoredFile }) {
  const box = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState("");
  const isPhoto =
    file.contentType.startsWith("image/") && file.sizeBytes <= MAX_PHOTO_SIZE;

  // Loads the photo only when it is about to scroll into view.
  useEffect(() => {
    if (!isPhoto) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        getViewUrl(file.id).then(setUrl, () => {}); // Without a link, the drawing stays.
      },
      { rootMargin: "200px" },
    );
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, [file.id, isPhoto]);

  return (
    <div
      ref={box}
      className={`thumbnail ${fileColor(file)}`}
      aria-hidden="true"
    >
      {url ? (
        <img src={url} alt="" onError={() => setUrl("")} />
      ) : (
        <DocumentPicture label={fileLabel(file.fileName)} />
      )}
    </div>
  );
}
