function ResultScreen({ result, onBack }) {
  const sourceSummary = result.fileNames.join(', ')

  return (
    <main className="result-screen">
      <div className="result-heading">
        <div>
          <span className="success-label"><span aria-hidden="true">✓</span> GENERATION COMPLETE</span>
          <h1>Your cheatsheet is ready.</h1>
          <p title={sourceSummary}>Generated from {result.fileNames.length} document{result.fileNames.length === 1 ? '' : 's'}: {sourceSummary}</p>
        </div>
        <button type="button" className="button button-secondary" onClick={onBack}>← Back to setup</button>
      </div>

      <section className="pdf-card" aria-label="Generated PDF">
        <div className="pdf-toolbar">
          <span className="pdf-name"><span className="file-badge" aria-hidden="true">PDF</span> Generated cheatsheet</span>
          <div className="download-actions">
            {result.texUrl && (
              <a className="button button-secondary" href={result.texUrl} download="cheatsheet.tex">Download LaTeX</a>
            )}
            <a className="button button-primary" href={`${result.pdfUrl}?download=1`} download="cheatsheet.pdf">Download PDF</a>
          </div>
        </div>
        <iframe className="pdf-viewer" src={`${result.pdfUrl}#view=FitH`} title="Generated cheatsheet PDF preview" />
        <div className="pdf-footer">
          <span>Review formulas and page count before printing.</span>
          <a href={result.pdfUrl} target="_blank" rel="noreferrer">Open PDF in a new tab ↗</a>
        </div>
      </section>
    </main>
  )
}

export default ResultScreen
