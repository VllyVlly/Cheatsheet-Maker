import { useState } from 'react'

const maxFileSize = 25 * 1024 * 1024
const maxCombinedFileSize = 25 * 1024 * 1024
const allowedExtensions = new Set(['pdf', 'docx', 'pptx'])

function fileTypeLabel(filename) {
  const extension = filename.split('.').pop()?.toLowerCase()
  return extension === 'docx' ? 'DOCX' : extension === 'pptx' ? 'PPTX' : 'PDF'
}

function FileUpload({ files, setFiles }) {
  const [selectionError, setSelectionError] = useState('')

  function handleFileChange(event) {
    const selected = Array.from(event.target.files || [])
    event.target.value = ''

    const unsupportedFile = selected.find((file) => {
      const extension = file.name.split('.').pop()?.toLowerCase()
      return !allowedExtensions.has(extension)
    })
    if (unsupportedFile) {
      setSelectionError(`${unsupportedFile.name}: choose a PDF, DOCX, or PPTX file.`)
      return
    }

    const oversizedFile = selected.find((file) => file.size > maxFileSize)
    if (oversizedFile) {
      setSelectionError(`${oversizedFile.name} exceeds the 25 MB per-file limit.`)
      return
    }

    const combinedSize = [...files, ...selected].reduce((total, file) => total + file.size, 0)
    if (combinedSize > maxCombinedFileSize) {
      setSelectionError('Keep the combined size of selected files under 25 MB so the upload fits the server request limit.')
      return
    }

    setFiles((current) => [...current, ...selected])
    setSelectionError('')
  }

  function removeFile(indexToRemove) {
    setFiles((current) => current.filter((_, index) => index !== indexToRemove))
    setSelectionError('')
  }

  return (
    <div className="upload-area">
      <input
        id="lecture-files"
        className="file-input"
        type="file"
        accept=".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        multiple
        onChange={handleFileChange}
      />
      <label className="upload-zone" htmlFor="lecture-files">
        <span className="upload-icon" aria-hidden="true">↑</span>
        <strong>{files.length ? 'Add more documents' : 'Choose documents to upload'}</strong>
        <span>PDF, DOCX, or PPTX · 25 MB per file · 25 MB combined upload target</span>
      </label>
      {selectionError && <p className="upload-error" role="alert">{selectionError}</p>}
      {files.length > 0 && (
        <div className="selected-files" aria-label="Selected documents">
          <p className="upload-summary">{files.length} selected · {(files.reduce((total, file) => total + file.size, 0) / (1024 * 1024)).toFixed(2)} MB total</p>
          {files.map((file, index) => (
            <div className="selected-file" key={`${file.name}-${file.size}-${file.lastModified}-${index}`}>
              <span className="file-badge" aria-hidden="true">{fileTypeLabel(file.name)}</span>
              <div className="file-details">
                <strong title={file.name}>{file.name}</strong>
                <span>{(file.size / (1024 * 1024)).toFixed(2)} MB</span>
              </div>
              <button className="remove-file" type="button" onClick={() => removeFile(index)} aria-label={`Remove ${file.name}`}>
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default FileUpload
