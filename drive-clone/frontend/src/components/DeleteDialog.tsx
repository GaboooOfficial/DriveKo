import { deleteFile, type StoredFile } from '../api'
import { useSubmit } from '../useSubmit'
import Dialog from './Dialog'

type Props = { file: StoredFile; onClose: () => void; onDeleted: () => void }

export default function DeleteDialog({ file, onClose, onDeleted }: Props) {
  const { onSubmit, busy, error } = useSubmit(async () => {
    await deleteFile(file.id)
    onDeleted()
  })

  return (
    <Dialog title="Delete file?" onClose={onClose}>
      <form onSubmit={onSubmit}>
        <p><strong className="wrap">{file.fileName}</strong> will be deleted for good. You can't undo this.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" autoFocus onClick={onClose}>Cancel</button>
          <button className="danger" disabled={busy}>{busy ? 'Deleting…' : 'Delete'}</button>
        </div>
      </form>
    </Dialog>
  )
}
