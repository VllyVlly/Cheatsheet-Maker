function FileUpload({ file, setFile }) {
  function handleFileChange(event) {
    setFile(event.target.files?.[0] || null)
    event.target.value = ''
  }

  return (
    <div className="upload-area">
      <input
        id="lecture-file"
        className="file-input"
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileChange}
      />
      <label className="upload-zone" htmlFor="lecture-file">
        <span className="upload-icon" aria-hidden="true">↑</span>
        <strong>{file ? 'Choose a different PDF' : 'Choose a PDF to upload'}</strong>
        <span>PDF files only · Maximum 25 MB</span>
      </label>
      {file && (
        <div className="selected-file">
          <span className="file-badge" aria-hidden="true">PDF</span>
          <div className="file-details">
            <strong title={file.name}>{file.name}</strong>
            <span>{(file.size / (1024 * 1024)).toFixed(2)} MB</span>
          </div>
          <button className="remove-file" type="button" onClick={() => setFile(null)} aria-label={`Remove ${file.name}`}>
            Remove
          </button>
        </div>
      )}
    </div>
  )
}

export default FileUpload
