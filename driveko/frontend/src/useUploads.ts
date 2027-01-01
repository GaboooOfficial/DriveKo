import { useState } from "react";
import {
  errorMessage,
  MAX_FILE_SIZE,
  uploadFile,
  type StoredFile,
} from "./api";

export type Upload = {
  id: number;
  name: string;
  percent: number;
  error?: string;
};

let nextId = 1;

/** Uploads files one after another, and keeps the progress of each. */
export function useUploads(onUploaded: (file: StoredFile) => void) {
  const [uploads, setUploads] = useState<Upload[]>([]);

  const dismiss = (id: number) =>
    setUploads((all) => all.filter((upload) => upload.id !== id));

  const change = (id: number, changes: Partial<Upload>) =>
    setUploads((all) =>
      all.map((upload) =>
        upload.id === id ? { ...upload, ...changes } : upload,
      ),
    );

  async function add(files: File[], folders: string[] = []) {
    const picked = files.map((file) => ({
      file,
      upload: {
        id: nextId++,
        name: file.name,
        percent: 0,
        error: checkFile(file),
      } as Upload,
    }));
    const refused = folders.map((name) => ({
      id: nextId++,
      name,
      percent: 0,
      error: "Folders can't be uploaded. Open it and choose the files inside.",
    }));
    setUploads((all) => [
      ...all,
      ...picked.map(({ upload }) => upload),
      ...refused,
    ]);

    for (const { file, upload } of picked) {
      if (upload.error) continue;
      try {
        const saved = await uploadFile(file, (percent) =>
          change(upload.id, { percent }),
        );
        dismiss(upload.id);
        onUploaded(saved);
      } catch (reason) {
        change(upload.id, { error: errorMessage(reason) });
      }
    }
  }

  return { uploads, add, dismiss };
}

function checkFile(file: File): string | undefined {
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_FILE_SIZE) return "This file is over 100 MB.";
}

/** Separates the files and folders that were dropped on the page. */
export function readDrop(data: DataTransfer): {
  files: File[];
  folders: string[];
} {
  const files: File[] = [];
  const folders: string[] = [];
  for (const item of data.items) {
    if (item.kind !== "file") continue;
    const entry = item.webkitGetAsEntry();
    const file = item.getAsFile();
    if (entry?.isDirectory) folders.push(entry.name);
    else if (file) files.push(file);
  }
  return { files, folders };
}
