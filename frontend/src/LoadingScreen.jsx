import { useEffect, useState } from 'react'

function formatElapsed(seconds) {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return minutes ? `${minutes}:${String(remainingSeconds).padStart(2, '0')}` : `${remainingSeconds}s`
}

function LoadingScreen({ fileName }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const startedAt = Date.now()
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <main className="loading-screen" aria-live="polite" aria-busy="true">
      <div className="loading-spinner" aria-hidden="true" />
      <span className="eyebrow">WORKING ON YOUR CHEATSHEET</span>
      <h1>Your notes are being processed.</h1>
      <p className="loading-file">{fileName}</p>
      <p className="loading-estimate">This usually takes a few minutes. Scanned or math-heavy PDFs can take longer.</p>
      <div className="elapsed-time"><span className="status-dot" /> Elapsed time <strong>{formatElapsed(elapsed)}</strong></div>
      <p className="loading-detail">Parsing, Gemini generation, and PDF compilation run in one request. Keep this page open.</p>
    </main>
  )
}

export default LoadingScreen
