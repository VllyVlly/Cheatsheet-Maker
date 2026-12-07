import { useState } from 'react'
import FileUpload from './FileUpload'

const contentTypes = [
  ['definition', 'Definitions'],
  ['theorem', 'Theorems'],
  ['example', 'Examples'],
  ['formula', 'Formulas'],
  ['explanation', 'Explanations'],
]

function SetupScreen({
  files,
  setFiles,
  apiKey,
  setApiKey,
  settings,
  setSettings,
  useOcr,
  setUseOcr,
  classifierPrompt,
  setClassifierPrompt,
  summarizerPrompt,
  setSummarizerPrompt,
  error,
  onSubmit,
}) {
  const [showApiKey, setShowApiKey] = useState(false)

  function updateSettings(event) {
    const { name, value } = event.target
    setSettings((current) => ({
      ...current,
      [name]: name === 'columns' ? Number(value) : value,
    }))
  }

  function toggleContentType(type) {
    setSettings((current) => {
      const included = new Set(current.included_content)
      if (included.has(type)) included.delete(type)
      else included.add(type)
      return { ...current, included_content: contentTypes.map(([key]) => key).filter((key) => included.has(key)) }
    })
  }

  return (
    <main className="setup-page">
      <section className="intro">
        <span className="eyebrow">FROM LECTURE FILE TO STUDY SHEET</span>
        <h1>Make your notes easier to review.</h1>
        <p>Combine lecture documents, tune the content and layout, then preview your generated PDF.</p>
      </section>

      <form className="setup-layout" onSubmit={onSubmit}>
        <div className="form-column">
          <section className="card">
            <div className="card-heading">
              <span className="step-number">01</span>
              <div>
                <h2>Choose lecture documents</h2>
                <p>Upload PDFs, Word documents, or PowerPoint files. Up to 25 MB per file.</p>
              </div>
            </div>
            <FileUpload files={files} setFiles={setFiles} />
            <label className="checkbox-option ocr-option">
              <input type="checkbox" checked={useOcr} onChange={(event) => setUseOcr(event.target.checked)} />
              <span>
                <strong>Use OCR for scanned PDF pages</strong>
                <small>Slower, but can extract text from pages that have no selectable text.</small>
              </span>
            </label>
          </section>

          <section className="card">
            <div className="card-heading">
              <span className="step-number">02</span>
              <div>
                <h2>Gemini API key</h2>
                <p>Use a key from Google AI Studio for this generation.</p>
              </div>
            </div>
            <div className="field">
              <label htmlFor="gemini-api-key">Your API key</label>
              <div className="secret-input-row">
                <input
                  id="gemini-api-key"
                  type={showApiKey ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck="false"
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                  placeholder="Paste your Gemini API key"
                  required
                />
                <button
                  type="button"
                  className="secret-toggle"
                  onClick={() => setShowApiKey((shown) => !shown)}
                  aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                >
                  {showApiKey ? 'Hide' : 'Show'}
                </button>
              </div>
              <span className="field-hint">
                <a href="https://ai.google.dev/gemini-api/docs/get-started" target="_blank" rel="noreferrer">Get a Gemini API key</a>. It stays in this page’s memory and is sent to Flask for this request.
              </span>
            </div>
          </section>

          <section className="card">
            <div className="card-heading">
              <span className="step-number">03</span>
              <div>
                <h2>Choose the content</h2>
                <p>Select the item types to keep in the final cheatsheet.</p>
              </div>
            </div>
            <div className="choice-grid">
              {contentTypes.map(([type, label]) => (
                <label className="checkbox-option" key={type}>
                  <input
                    type="checkbox"
                    checked={settings.included_content.includes(type)}
                    onChange={() => toggleContentType(type)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            {!settings.included_content.length && (
              <p className="field-error">Choose at least one content type.</p>
            )}
          </section>

          <section className="card">
            <div className="card-heading">
              <span className="step-number">04</span>
              <div>
                <h2>Set the page layout</h2>
                <p>These settings control the generated LaTeX document.</p>
              </div>
            </div>
            <div className="settings-grid">
              <div className="field">
                <label htmlFor="font-size">Font size</label>
                <select id="font-size" name="font_size" value={settings.font_size} onChange={updateSettings}>
                  <option value="tiny">Tiny</option>
                  <option value="scriptsize">Extra small</option>
                  <option value="footnotesize">Small</option>
                  <option value="small">Medium</option>
                  <option value="normalsize">Standard</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="columns">Columns</label>
                <select id="columns" name="columns" value={settings.columns} onChange={updateSettings}>
                  {[1, 2, 3, 4].map((number) => (
                    <option key={number} value={number}>{number} {number === 1 ? 'column' : 'columns'}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="paper-size">Paper size</label>
                <select id="paper-size" name="paper_size" value={settings.paper_size} onChange={updateSettings}>
                  <option value="a4">A4</option>
                  <option value="letter">US Letter</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="margin">Page margin</label>
                <input
                  id="margin"
                  name="margin"
                  type="text"
                  value={settings.margin}
                  onChange={updateSettings}
                  pattern="[0-9]+([.][0-9]+)?(in|cm|mm|pt)"
                  title="Use a positive measurement such as 1in, 1.5cm, or 10mm"
                  required
                />
                <span className="field-hint">For example: 1in, 1.5cm, or 10mm</span>
              </div>
              <div className="field">
                <label htmlFor="detail-level">Level of detail</label>
                <select id="detail-level" name="detail_level" value={settings.detail_level} onChange={updateSettings}>
                  <option value="compact">Compact</option>
                  <option value="balanced">Balanced</option>
                  <option value="detailed">Detailed</option>
                </select>
              </div>
              <fieldset className="field orientation-field">
                <legend>Orientation</legend>
                <div className="segmented-control">
                  {['portrait', 'landscape'].map((orientation) => (
                    <label key={orientation}>
                      <input
                        type="radio"
                        name="orientation"
                        value={orientation}
                        checked={settings.orientation === orientation}
                        onChange={updateSettings}
                      />
                      <span>{orientation === 'portrait' ? 'Portrait' : 'Landscape'}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </section>

          <details className="card advanced-card">
            <summary>Advanced prompts <span>Optional</span></summary>
            <p className="advanced-copy">Add instructions for the classifier and summarizer for this run.</p>
            <div className="field">
              <label htmlFor="classifier-prompt">Classifier prompt</label>
              <textarea
                id="classifier-prompt"
                rows="3"
                maxLength={10000}
                value={classifierPrompt}
                onChange={(event) => setClassifierPrompt(event.target.value)}
                placeholder="e.g. Focus on definitions and worked examples."
              />
            </div>
            <div className="field">
              <label htmlFor="summarizer-prompt">Summarizer prompt</label>
              <textarea
                id="summarizer-prompt"
                rows="3"
                maxLength={10000}
                value={summarizerPrompt}
                onChange={(event) => setSummarizerPrompt(event.target.value)}
                placeholder="e.g. Keep definitions concise and preserve all math."
              />
            </div>
          </details>

          {error && (
            <div className="error-message" role="alert">
              <strong>Generation didn’t complete.</strong>
              <p>{error}</p>
            </div>
          )}

          <div className="submit-row">
            <span>{files.length && apiKey.trim() ? `${files.length} document${files.length === 1 ? '' : 's'} ready` : 'Select documents and enter your key'}</span>
            <button className="button button-primary" type="submit" disabled={!files.length || !apiKey.trim() || !settings.included_content.length}>
              Generate cheatsheet <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>

        <aside className="info-panel">
          <div className="preview-illustration" aria-hidden="true">
            <div className={`paper-preview ${settings.orientation}`}>
              <div className="paper-title-line" />
              <div className="paper-columns" style={{ gridTemplateColumns: `repeat(${settings.columns}, 1fr)` }}>
                {Array.from({ length: settings.columns }, (_, index) => (
                  <div className="paper-column" key={index}>
                    <i /><b /><b /><em>f(x) = y</em><b /><b />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <h2>Keep the essentials close.</h2>
          <p>Choose what to include, adjust the page, and inspect the PDF before downloading.</p>
          <ul className="feature-list">
            <li>PDF, DOCX, and PPTX inputs</li>
            <li>Content and detail controls</li>
            <li>PDF preview and editable LaTeX</li>
          </ul>
          <div className="privacy-note">
            <strong>Local testing</strong>
            <p>Your key and documents are sent to Flask. The key is used for this generation and isn’t saved by the app; extracted content is sent to Gemini.</p>
          </div>
        </aside>
      </form>
    </main>
  )
}

export default SetupScreen
