import { useEffect, useState } from 'react'

function ResultScreen({ result, onBack, onReorder, onClearReorderError, isReordering, reorderError }) {
  const sourceSummary = result.fileNames.join(', ')
  const [sectionOrder, setSectionOrder] = useState(result.sectionOrder)

  useEffect(() => {
    setSectionOrder(result.sectionOrder)
  }, [result.sectionOrder])

  const sectionsByTitle = new Map(result.sections.map((section) => [section.title, section]))
  const orderedSections = sectionOrder
    .map((title) => sectionsByTitle.get(title))
    .filter(Boolean)
  const hasOrderChanges = sectionOrder.some((title, index) => title !== result.sectionOrder[index])

  function moveSection(index, direction) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= sectionOrder.length) return
    onClearReorderError()

    setSectionOrder((current) => {
      const updated = [...current]
      const [movedSection] = updated.splice(index, 1)
      updated.splice(targetIndex, 0, movedSection)
      return updated
    })
  }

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

      {orderedSections.length > 0 && (
        <section className="section-order-card" aria-label="Reorder cheatsheet sections">
          <div className="section-order-heading">
            <div>
              <h2>Section order</h2>
              <p>Move sections up or down, then rebuild the PDF. This won’t call Gemini again.</p>
              <span className={`order-draft-label ${hasOrderChanges ? 'changed' : ''}`} aria-live="polite">
                {hasOrderChanges ? 'Order changed · apply it to update the PDF' : 'Matches the current PDF'}
              </span>
            </div>
            <button
              type="button"
              className="button button-primary"
              onClick={() => onReorder(sectionOrder)}
              disabled={!hasOrderChanges || isReordering}
            >
              {isReordering ? 'Updating PDF…' : 'Apply order'}
            </button>
          </div>

          <ol className="section-order-list">
            {orderedSections.map((section, index) => (
              <li className="section-order-row" key={section.title}>
                <span className="section-position">{index + 1}</span>
                <div className="section-order-name">
                  <strong>{section.title}</strong>
                  <span>{section.item_count} item{section.item_count === 1 ? '' : 's'}</span>
                </div>
                <div className="section-order-buttons">
                  <button
                    type="button"
                    className="order-button"
                    onClick={() => moveSection(index, -1)}
                    disabled={index === 0 || isReordering}
                    aria-label={`Move ${section.title} up`}
                    title="Move up"
                  >↑</button>
                  <button
                    type="button"
                    className="order-button"
                    onClick={() => moveSection(index, 1)}
                    disabled={index === orderedSections.length - 1 || isReordering}
                    aria-label={`Move ${section.title} down`}
                    title="Move down"
                  >↓</button>
                </div>
              </li>
            ))}
          </ol>
          {reorderError && <p className="error-message reorder-error" role="alert">{reorderError}</p>}
        </section>
      )}

      <section className="pdf-card" aria-label="Generated PDF" aria-busy={isReordering}>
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
