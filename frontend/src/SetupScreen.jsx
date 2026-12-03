import { useState } from 'react'
import FileUpload from './FileUpload'

function SetupScreen({
  file,
  setFile,
  apiKey,
  setApiKey,
  settings,
  setSettings,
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

  return (
    <main className="setup-page">
      <section className="intro">
        <span className="eyebrow">FROM LECTURE FILE TO STUDY SHEET</span>
        <h1>Make your notes easier to review.</h1>
        <p>Upload one PDF, choose a layout, and send it through the current parsing and generation pipeline.</p>
      </section>

      <form className="setup-layout" onSubmit={onSubmit}>
        <div className="form-column">
          <section className="card">
            <div className="card-heading">
              <span className="step-number">01</span>
              <div>
                <h2>Choose a lecture PDF</h2>
                <p>The current backend accepts one PDF at a time, up to 25 MB.</p>
              </div>
            </div>
            <FileUpload file={file} setFile={setFile} />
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
                <h2>Set the page layout</h2>
                <p>These options are sent to the LaTeX assembler.</p>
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
            <span>{file && apiKey.trim() ? 'Ready to generate' : 'Select a PDF and enter your key'}</span>
            <button className="button button-primary" type="submit" disabled={!file || !apiKey.trim()}>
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
          <p>Test how parsing, Gemini prompts, and layout settings shape the final PDF.</p>
          <ul className="feature-list">
            <li>Definitions and theorems</li>
            <li>Formulas and explanations</li>
            <li>Editable LaTeX source</li>
          </ul>
          <div className="privacy-note">
            <strong>Local testing</strong>
            <p>Your key and PDF are sent to Flask. The key is used for this request and isn’t saved by the app; extracted content is sent to Gemini.</p>
          </div>
        </aside>
      </form>
    </main>
  )
}

export default SetupScreen
