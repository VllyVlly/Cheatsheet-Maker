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
  paper_size: 'a4',
  detail_level: 'balanced',
  included_content: ['definition', 'theorem', 'example', 'formula', 'explanation'],
}

const wait = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds))

async function readJson(response) {
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new Error('The server returned an unexpected response. Check that Flask is running.')
  }
  return response.json()
}

function apiError(response, data, fallback, context = 'generation') {
  if (response.status === 409) {
    return context === 'reorder'
      ? 'The backend is busy with another generation or PDF update. Try again shortly.'
      : 'The backend is already processing another generation. Wait for it to finish, then try again.'
  }
  if (response.status === 413) {
    return 'The upload is too large. Keep each file under 25 MB and the combined files under 25 MB.'
  }
  if (response.status === 404 && context === 'reorder') {
    return 'This generation has expired or the backend restarted. Generate the cheatsheet again to reorder it.'
  }
  return data.error || fallback
}

function App() {
  const [view, setView] = useState('setup')
  const [files, setFiles] = useState([])
  const [apiKey, setApiKey] = useState('')
  const [settings, setSettings] = useState(initialSettings)
  const [useOcr, setUseOcr] = useState(true)
  const [classifierPrompt, setClassifierPrompt] = useState('')
  const [summarizerPrompt, setSummarizerPrompt] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [progress, setProgress] = useState(null)
  const [startedAt, setStartedAt] = useState(null)
  const [isReordering, setIsReordering] = useState(false)
  const [reorderError, setReorderError] = useState('')

  async function handleGenerate(event) {
    event.preventDefault()
    if (!files.length || !apiKey.trim()) {
      setError(!files.length
        ? 'Choose at least one document before generating your cheatsheet.'
        : 'Enter your Gemini API key before generating your cheatsheet.')
      return
    }

    const form = new FormData()
    files.forEach((file) => form.append('files', file))
    form.append('settings', JSON.stringify(settings))
    form.append('use_ocr', String(useOcr))
    form.append('classifier_prompt', classifierPrompt)
    form.append('summarizer_prompt', summarizerPrompt)

    setError('')
    setResult(null)
    setStartedAt(Date.now())
    setProgress({ status: 'queued', stage: 'queued', detail: 'Submitting your documents' })
    setView('loading')

    try {
      const submitResponse = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'X-Gemini-API-Key': apiKey.trim() },
        body: form,
      })
      const submitData = await readJson(submitResponse)
      if (!submitResponse.ok) {
        throw new Error(apiError(submitResponse, submitData, 'Could not start generation.'))
      }
      if (!submitData.job_id) throw new Error('The server did not return a generation job ID.')

      let pollFailures = 0
      while (true) {
        await wait(1000)

        let statusResponse
        try {
          statusResponse = await fetch(`/api/jobs/${submitData.job_id}`)
        } catch {
          pollFailures += 1
          setProgress((current) => ({
            ...current,
            detail: `Connection interrupted. Reconnecting (${pollFailures}/5)…`,
          }))
          if (pollFailures >= 5) {
            throw new Error('Lost the connection while checking progress. The server job may still be running; retry after checking Flask.')
          }
          continue
        }

        const statusData = await readJson(statusResponse)
        if (!statusResponse.ok) {
          throw new Error(apiError(statusResponse, statusData, 'Could not read generation status.'))
        }
        pollFailures = 0
        setProgress(statusData)

        if (statusData.status === 'failed') {
          throw new Error(statusData.error || 'Generation failed.')
        }
        if (statusData.status === 'succeeded') {
          if (!statusData.pdf_url) throw new Error('The server did not return a PDF link.')
          setResult({
            jobId: submitData.job_id,
            pdfUrl: statusData.pdf_url,
            texUrl: statusData.tex_url,
            fileNames: files.map((file) => file.name),
            sections: statusData.sections || [],
            sectionOrder: statusData.section_order || [],
          })
          setView('result')
          return
        }
      }
    } catch (requestError) {
      setError(requestError.message === 'Failed to fetch'
        ? 'Could not reach Flask. Start the backend, then try again.'
        : requestError.message)
      setView('setup')
    }
  }

  async function handleReorder(sectionOrder) {
    if (!result) return

    setIsReordering(true)
    setReorderError('')
    try {
      const response = await fetch(`/api/jobs/${result.jobId}/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section_order: sectionOrder }),
      })
      const data = await readJson(response)
      if (!response.ok) {
        throw new Error(apiError(response, data, 'Could not update section order.', 'reorder'))
      }

      setResult((current) => ({
        ...current,
        pdfUrl: data.pdf_url,
        texUrl: data.tex_url,
        sections: data.sections,
        sectionOrder: data.section_order,
      }))
    } catch (requestError) {
      setReorderError(requestError.message === 'Failed to fetch'
        ? 'Could not reach Flask. Start the backend, then try again.'
        : requestError.message)
    } finally {
      setIsReordering(false)
    }
  }

  function returnToSetup() {
    setResult(null)
    setProgress(null)
    setError('')
    setReorderError('')
    setView('setup')
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="/" onClick={(event) => { event.preventDefault(); returnToSetup() }}>
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>Cheatsheet<span className="brand-light"> Maker</span></span>
        </a>
        <span className="header-note">A LOCAL BACKEND TESTING APP</span>
      </header>

      <div className="app-content">
        {view === 'setup' && (
          <SetupScreen
            files={files}
            setFiles={setFiles}
            apiKey={apiKey}
            setApiKey={setApiKey}
            settings={settings}
            setSettings={setSettings}
            useOcr={useOcr}
            setUseOcr={setUseOcr}
            classifierPrompt={classifierPrompt}
            setClassifierPrompt={setClassifierPrompt}
            summarizerPrompt={summarizerPrompt}
            setSummarizerPrompt={setSummarizerPrompt}
            error={error}
            onSubmit={handleGenerate}
          />
        )}
        {view === 'loading' && (
          <LoadingScreen files={files} progress={progress} startedAt={startedAt} />
        )}
        {view === 'result' && result && (
          <ResultScreen
            result={result}
            onBack={returnToSetup}
            onReorder={handleReorder}
            onClearReorderError={() => setReorderError('')}
            isReordering={isReordering}
            reorderError={reorderError}
          />
        )}
      </div>

      <footer className="site-footer">
        <span>Generated files are served by your local Flask backend.</span>
      </footer>
    </div>
  )
}

export default App
