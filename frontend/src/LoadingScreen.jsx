import { useEffect, useState } from 'react'

const stages = [
  ['parsing', 'Reading documents'],
  ['classifying', 'Finding key content'],
  ['summarizing', 'Condensing notes'],
  ['assembling', 'Laying out the sheet'],
  ['compiling', 'Building the PDF'],
]

function formatElapsed(seconds) {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return minutes
    ? `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
    : `${remainingSeconds}s`
}

function LoadingScreen({ files, progress, startedAt }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [startedAt])

  const currentStage = stages.findIndex(([stage]) => stage === progress?.stage)
  const hasCount = Number.isFinite(progress?.current)
    && Number.isFinite(progress?.total)
    && progress.total > 0
  const countProgress = hasCount
    ? Math.min(100, Math.round((progress.current / progress.total) * 100))
    : 0

  return (
    <main className="loading-screen" aria-busy="true">
      <span className="eyebrow">WORKING ON YOUR CHEATSHEET</span>
      <h1>Your notes are being processed.</h1>
      <p className="loading-file">{files.map((file) => file.name).join(' · ')}</p>

      <section className="progress-card" aria-label="Generation progress">
        <p className="progress-detail" aria-live="polite" aria-atomic="true">{progress?.detail || 'Starting the generation job…'}</p>
        {hasCount && (
          <div className="progress-count">
            <div
              className="progress-track"
              role="progressbar"
              aria-label={`${progress.unit === 'pages' ? 'Page' : 'Document'} progress`}
              aria-valuemin="0"
              aria-valuemax={progress.total}
              aria-valuenow={progress.current}
            >
              <span style={{ width: `${countProgress}%` }} />
            </div>
            <span>{progress.unit === 'pages' ? 'Page' : 'Document'} {progress.current} of {progress.total}</span>
          </div>
        )}

        <ol className="stage-list">
          {stages.map(([stage, label], index) => {
            const state = index < currentStage ? 'complete' : index === currentStage ? 'active' : 'upcoming'
            return (
              <li className={`stage-item ${state}`} key={stage}>
                <span className="stage-marker" aria-hidden="true">{state === 'complete' ? '✓' : index + 1}</span>
                <span>{label}</span>
              </li>
            )
          })}
        </ol>
      </section>

      <div className="elapsed-time"><span className="status-dot" /> Elapsed time <strong>{formatElapsed(elapsed)}</strong></div>
      <p className="loading-detail">There is no reliable ETA yet. First runs and scanned or math-heavy documents can take longer. Keep this page open.</p>
    </main>
  )
}

export default LoadingScreen
