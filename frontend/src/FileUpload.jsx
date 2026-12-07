function fileTypeLabel(filename) {
  const extension = filename.split('.').pop()?.toLowerCase()
  return extension === 'docx' ? 'DOCX' : extension === 'pptx' ? 'PPTX' : 'PDF'
}

function FileUpload({ files, setFiles }) {
  function handleFileChange(event) {
    const selected = Array.from(event.target.files || [])
    setFiles((current) => [...current, ...selected])
    event.target.value = ''
  }

  function removeFile(indexToRemove) {
    setFiles((current) => current.filter((_, index) => index !== indexToRemove))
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
        <span>PDF, DOCX, or PPTX · 25 MB per file · 26 MB total request limit</span>
      </label>
      {files.length > 0 && (
        <div className="selected-files" aria-label="Selected documents">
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
