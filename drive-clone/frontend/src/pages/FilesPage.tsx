import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { errorMessage, getFileUrl, listFiles, logout, MAX_FILE_SIZE, uploadFile, type StoredFile } from '../api'
import { useUser } from '../auth'
import DeleteDialog from '../components/DeleteDialog'
import Logo from '../components/Logo'
import RenameDialog from '../components/RenameDialog'
import { fileKind, fileLabel, formatDate, formatSize } from '../format'

type Upload = { id: number; name: string; percent: number; error?: string }

let nextUploadId = 1

export default function FilesPage() {
  const user = useUser()
  const [files, setFiles] = useState<StoredFile[] | null>(null)
  const [uploads, setUploads] = useState<Upload[]>([])
  const [error, setError] = useState('')
  const [renaming, setRenaming] = useState<StoredFile | null>(null)
  const [deleting, setDeleting] = useState<StoredFile | null>(null)
  const picker = useRef<HTMLInputElement>(null)

  const load = useCallback(() => {
    listFiles().then(setFiles, (reason) => setError(errorMessage(reason)))
  }, [])

  useEffect(load, [load])

  function changeUpload(id: number, change: Partial<Upload>) {
    setUploads((all) => all.map((upload) => (upload.id === id ? { ...upload, ...change } : upload)))
  }

  const removeUpload = (id: number) => setUploads((all) => all.filter((upload) => upload.id !== id))

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? [], (file) => ({
      file,
      upload: { id: nextUploadId++, name: file.name, percent: 0, error: checkFile(file) },
    }))
    event.target.value = '' // Lets the user pick the same file again.
    setUploads((all) => [...all, ...picked.map(({ upload }) => upload)])

    for (const { file, upload } of picked) {
      if (upload.error) continue
      try {
        const saved = await uploadFile(file, (percent) => changeUpload(upload.id, { percent }))
        setFiles((all) => [saved, ...(all ?? [])])
        removeUpload(upload.id)
      } catch (reason) {
        changeUpload(upload.id, { error: errorMessage(reason) })
      }
    }
  }

  async function view(file: StoredFile) {
    setError('')
    // Opened before the request, because browsers block tabs that open later.
    const tab = window.open('', '_blank')
    if (tab) tab.opener = null
    try {
      const url = await getFileUrl(file.id, false)
      if (tab) tab.location.replace(url)
      else window.location.assign(url)
    } catch (reason) {
      tab?.close()
      setError(errorMessage(reason))
    }
  }

  async function download(file: StoredFile) {
    setError('')
    try {
      window.location.assign(await getFileUrl(file.id, true))
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  async function onLogout() {
    setError('')
    try {
      await logout()
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  return (
    <>
      <title>My files - DriveKo</title>
      <header className="top">
        <Logo />
        <div className="account">
          <span className="account-name">{user?.firstName} {user?.lastName}</span>
          <button onClick={onLogout}>Log out</button>
        </div>
      </header>

      <main className="files">
        <div className="files-head">
          <h1>My files</h1>
          <button className="primary" onClick={() => picker.current?.click()}>Upload files</button>
          <input ref={picker} type="file" multiple hidden onChange={onPick} />
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}{' '}
            {!files && (
              <button
                className="link"
                onClick={() => {
                  setError('')
                  load()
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
                <span className="wrap">{upload.name}</span>
                {upload.error ? (
                  <>
                    <span className="field-error" role="alert">{upload.error}</span>
                    <button className="link" onClick={() => removeUpload(upload.id)}>Dismiss</button>
                  </>
                ) : (
                  <>
                    <progress max={100} value={upload.percent} aria-label={`Uploading ${upload.name}`} />
                    <span className="percent">{upload.percent}%</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        {!files && !error && <p>Loading your files…</p>}

        {files?.length === 0 && (
          <div className="empty">
            <h2>No files yet</h2>
            <p>Upload your first file and it will show up here. Each file can be up to 100 MB.</p>
          </div>
        )}

        {files && files.length > 0 && (
          <table>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Size</th>
                <th scope="col">Added</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {files.map((file) => (
                <tr key={file.id}>
                  <td className="name">
                    <div>
                      <span className={`label ${fileKind(file.contentType)}`} aria-hidden="true">
                        {fileLabel(file.fileName)}
                      </span>
                      <span className="wrap">{file.fileName}</span>
                    </div>
                  </td>
                  <td className="size">{formatSize(file.sizeBytes)}</td>
                  <td className="date">{formatDate(file.createdAt)}</td>
                  <td className="actions">
                    <button className="link" aria-label={`View ${file.fileName}`} onClick={() => view(file)}>View</button>
                    <button className="link" aria-label={`Download ${file.fileName}`} onClick={() => download(file)}>Download</button>
                    <button className="link" aria-label={`Rename ${file.fileName}`} onClick={() => setRenaming(file)}>Rename</button>
                    <button className="link red" aria-label={`Delete ${file.fileName}`} onClick={() => setDeleting(file)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </main>

      {renaming && (
        <RenameDialog
          file={renaming}
          onClose={() => setRenaming(null)}
          onRenamed={(renamed) => {
            setFiles((all) => all?.map((file) => (file.id === renamed.id ? renamed : file)) ?? null)
            setRenaming(null)
          }}
        />
      )}
      {deleting && (
        <DeleteDialog
          file={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setFiles((all) => all?.filter((file) => file.id !== deleting.id) ?? null)
            setDeleting(null)
          }}
        />
      )}
    </>
  )
}

function checkFile(file: File): string | undefined {
  if (file.size === 0) return 'This file is empty.'
  if (file.size > MAX_FILE_SIZE) return 'This file is over 100 MB.'
}
