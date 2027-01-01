import type { StoredFile } from "./api";

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

/** Today, Yesterday, or a short date. The year is left out when it is this year. */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 1,
  );
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  const year =
    date.getFullYear() === today.getFullYear() ? undefined : "numeric";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year,
  });
}

function ending(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** The short label on a file's picture, such as PDF. */
export function fileLabel(name: string): string {
  const end = ending(name);
  return end && end.length <= 4 ? end.toUpperCase() : "FILE";
}

export type Category = "photos" | "documents" | "videos" | "other";

const documentEndings = [
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "csv",
  "ppt",
  "pptx",
  "odt",
  "ods",
  "odp",
  "rtf",
  "txt",
  "md",
];

export function categoryOf(file: StoredFile): Category {
  if (file.contentType.startsWith("image/")) return "photos";
  if (file.contentType.startsWith("video/")) return "videos";
  return file.contentType === "application/pdf" ||
    documentEndings.includes(ending(file.fileName))
    ? "documents"
    : "other";
}

/** The color of a file's picture. */
export function fileColor(file: StoredFile): string {
  if (
    file.contentType.startsWith("video/") ||
    file.contentType.startsWith("audio/")
  )
    return "purple";
  if (file.contentType.startsWith("image/")) return "amber";
  const end = ending(file.fileName);
  if (
    file.contentType === "application/pdf" ||
    ["ppt", "pptx", "odp"].includes(end)
  )
    return "red";
  if (["xls", "xlsx", "ods", "csv"].includes(end)) return "green";
  return documentEndings.includes(end) ? "blue" : "gray";
}

export type Preview = "image" | "video" | "audio" | "pdf" | "text" | "none";

/** How DriveKo can show the file. Browsers can't show Word or Excel files, for example. */
export function previewOf({ contentType }: StoredFile): Preview {
  if (contentType === "application/pdf") return "pdf";
  if (contentType === "text/plain") return "text";
  const group = contentType.split("/")[0];
  return group === "image" || group === "video" || group === "audio"
    ? group
    : "none";
}
