import { renameFile, type StoredFile } from "../api";
import { useSubmit } from "../useSubmit";
import Dialog from "./Dialog";
import Field from "./Field";

type Props = {
  file: StoredFile;
  onClose: () => void;
  onRenamed: (file: StoredFile) => void;
};

export default function RenameDialog({ file, onClose, onRenamed }: Props) {
  const { onSubmit, busy, error, fields } = useSubmit(async (form) => {
    onRenamed(await renameFile(file.id, String(form.get("fileName")).trim()));
  });

  return (
    <Dialog title="Rename file" onClose={onClose}>
      <h2>Rename file</h2>
      <form onSubmit={onSubmit}>
        <Field
          label="New name"
          name="fileName"
          defaultValue={file.fileName}
          maxLength={255}
          autoComplete="off"
          autoFocus
          onFocus={(event) => {
            // Selects the name without its ending, so typing doesn't remove ".pdf".
            const dot = file.fileName.lastIndexOf(".");
            event.target.setSelectionRange(
              0,
              dot > 0 ? dot : file.fileName.length,
            );
          }}
          error={fields.fileName}
        />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : "Save name"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
