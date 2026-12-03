import { useState } from 'react'
import SetupScreen from './SetupScreen'
import LoadingScreen from './LoadingScreen'
import ResultScreen from './ResultScreen'
import './App.css'

const initialSettings = {
  font_size: 'footnotesize',
  columns: 2,
  margin: '1in',
  orientation: 'portrait',
}

function App() {
  const [view, setView] = useState('setup')
  const [file, setFile] = useState(null)
  const [apiKey, setApiKey] = useState('')
  const [settings, setSettings] = useState(initialSettings)
  const [classifierPrompt, setClassifierPrompt] = useState('')
  const [summarizerPrompt, setSummarizerPrompt] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  async function handleGenerate(event) {
    event.preventDefault()
    if (!file || !apiKey.trim()) {
      setError(!file
        ? 'Choose a PDF before generating your cheatsheet.'
        : 'Enter your Gemini API key before generating your cheatsheet.')
      return
    }

    const form = new FormData()
    form.append('file', file)
    form.append('settings', JSON.stringify(settings))
    form.append('classifier_prompt', classifierPrompt)
    form.append('summarizer_prompt', summarizerPrompt)

    setError('')
    setResult(null)
    setView('loading')

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'X-Gemini-API-Key': apiKey.trim() },
        body: form,
      })
      const contentType = response.headers.get('content-type') || ''
      if (!contentType.includes('application/json')) {
        throw new Error('The server returned an unexpected response. Check that Flask is running.')
      }

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Generation failed. Check the Flask logs and try again.')
      if (!data.pdf_url) throw new Error('The server did not return a PDF link.')

      setResult({ pdfUrl: data.pdf_url, texUrl: data.tex_url, fileName: file.name })
      setView('result')
    } catch (requestError) {
      setError(requestError.message === 'Failed to fetch'
        ? 'Could not reach Flask. Start the backend, then try again.'
        : requestError.message)
      setView('setup')
    }
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="/" onClick={(event) => { event.preventDefault(); setView('setup') }}>
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>Cheatsheet<span className="brand-light"> Maker</span></span>
        </a>
        <span className="header-note">A LOCAL BACKEND TESTING APP</span>
      </header>

      <div className="app-content">
        {view === 'setup' && (
          <SetupScreen
            file={file}
            setFile={setFile}
            apiKey={apiKey}
            setApiKey={setApiKey}
            settings={settings}
            setSettings={setSettings}
            classifierPrompt={classifierPrompt}
            setClassifierPrompt={setClassifierPrompt}
            summarizerPrompt={summarizerPrompt}
            setSummarizerPrompt={setSummarizerPrompt}
            error={error}
            onSubmit={handleGenerate}
          />
        )}
        {view === 'loading' && <LoadingScreen fileName={file?.name} />}
        {view === 'result' && result && (
          <ResultScreen result={result} onBack={() => setView('setup')} />
        )}
      </div>

      <footer className="site-footer">
        <span>Generated files are served by your local Flask backend.</span>
      </footer>
    </div>
  )
}

export default App
