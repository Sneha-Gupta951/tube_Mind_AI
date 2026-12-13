import { fetchWithRetry, captionMessage } from '../utils/captions.js'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import { analyzeTranscript, MAX_TRANSCRIPT_BYTES } from '../utils/analysisApi.js'
import { parseYouTubeUrl } from '../utils/youtube.js'

export default function NewAnalysis({ onResult }) {
  const [params] = useSearchParams()
  const [url, setUrl] = useState(params.get('url') || '')
  const [transcript, setTranscript] = useState('')
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [phase, setPhase] = useState('')
  const [captionError, setCaptionError] = useState('')
  const [manual, setManual] = useState(false)
  const pending = Boolean(phase)
  const [engine,setEngine] = useState('groq')
  const [retryAt, setRetryAt] = useState(null)
  const [now, setNow] = useState(Date.now)
  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000))
  const limited = engine === 'groq' && retryAt !== null
  useEffect(() => {
    if (!retryAt || retryAt <= Date.now()) return
    const timer = setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= retryAt) clearInterval(timer)
    }, 1000)
    return () => clearInterval(timer)
  }, [retryAt])
  const [readingFile, setReadingFile] = useState(false)
  const [mode,setMode] = useState('Quick')
  const [language,setLanguage] = useState('English')
  const request = useRef(null)
  const navigate = useNavigate()

  useEffect(() => () => request.current?.abort(), [])

  async function loadFile(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setError('')
    if (!/\.(txt|srt|vtt)$/i.test(file.name)) {
      setError('Choose a TXT, SRT or VTT file.')
      return
    }
    if (file.size > MAX_TRANSCRIPT_BYTES) {
      setError('The transcript exceeds the 1,000,000-byte limit.')
      return
    }
    setReadingFile(true)
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      if (!text.trim() || text.includes('\0')) {
        setError('Choose a non-empty plain-text transcript file.')
        return
      }
      setTranscript(text)
      setFileName(file.name)
    } catch {
      setError('Could not read the file. Save it as UTF-8 plain text and try again.')
    } finally {
      setReadingFile(false)
    }
  }

  async function submit(event) {
    event.preventDefault()
    const local = event.nativeEvent.submitter?.value === 'local'
    if (request.current || readingFile || (limited && remaining && !local)) return
    const processing = local ? 'local' : engine
    const format = local && mode !== 'Detailed' ? 'Quick' : mode
    setError('')
    if (url.length > 2048 || !parseYouTubeUrl(url)) {
      setError('Enter a valid HTTPS YouTube video link.')
      return
    }
    const controller = new AbortController()
    request.current = controller
    const videoUrl = url.trim()
    let source = transcript

    try {
      if (!manual && !source) {
        setCaptionError('')
        setPhase('Fetching YouTube captions…')
        try {
          const captions = await fetchWithRetry(
            () => analyzeTranscript({ video_url: videoUrl },
              AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]), '/api/v1/captions'),
            controller.signal,
            () => setPhase('Retrying YouTube captions…')
          )
          if (typeof captions.transcript !== 'string' || !captions.transcript.trim()) {
            setCaptionError(captionMessage({ status: 404 }))
            return
          }
          source = captions.transcript
          setTranscript(source)
        } catch (failure) {
          if (controller.signal.aborted) return
          if ([401, 403, 422].includes(failure.status) || (!failure.status &&
              !(failure instanceof TypeError) && failure.name !== 'TimeoutError')) {
            setError(failure.message)
          } else {
            setCaptionError(captionMessage(failure))
          }
          return
        }
      }

      if (!source.trim() || source.includes('\0')) {
        setError('Paste a transcript or upload a non-empty TXT, SRT or VTT file.')
        return
      }
      if (new TextEncoder().encode(source).length > MAX_TRANSCRIPT_BYTES) {
        setError('The transcript exceeds the 1,000,000-byte limit.')
        return
      }

      setPhase('Generating your summary…')
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(40_000)])
      const result = await analyzeTranscript({ video_url: videoUrl, transcript: source, engine: processing, mode: format, language }, signal)
      onResult({ ...result, transcript: source, engine: processing, mode: format, language, key: crypto.randomUUID() })
      navigate('/workspace/result')
    } catch (failure) {
      if (!controller.signal.aborted) {
        if (failure.status === 429 && processing === 'groq') {
          const current = Date.now()
          setNow(current)
          setRetryAt(current + failure.retrySeconds * 1000)
          return
        }
        if (processing === 'groq') setRetryAt(null)
        setError(failure.name === 'TimeoutError'
          ? 'Analysis took too long. Try again.'
          : failure instanceof TypeError ? 'Could not reach the analysis service. Try again.' : failure.message)
      }
    } finally {
      request.current = null
      if (!controller.signal.aborted) setPhase('')
    }
  }

  return <>
    <header className="site-header"><div className="container header-inner"><Brand /><Link to="/library">Library</Link><Link to="/" className="button secondary"><ArrowLeft size={15} /> Home</Link></div></header>
    <main className="container standalone">
      <h1>New analysis</h1>
      <p>Paste a YouTube link to summarize its captions.</p>
      <form className="analysis-form" onSubmit={submit} noValidate aria-busy={pending}>
        <label htmlFor="analysis-url">YouTube video URL</label>
        <input id="analysis-url" type="url" placeholder="https://www.youtube.com/watch?v=…" value={url} disabled={pending || readingFile} onChange={(event) => {
          const next = event.target.value
          if (parseYouTubeUrl(next) !== parseYouTubeUrl(url)) {
            setTranscript('')
            setFileName('')
            setManual(false)
            setCaptionError('')
          }
          setUrl(next)
          setError('')
        }} />
        {captionError && <>
          <p role="alert">{captionError}</p>
          <button type="button" className="button secondary" disabled={pending} onClick={() => {
            setManual(true)
            setCaptionError('')
            setError('')
          }}>Add transcript (optional)</button>
        </>}
        {manual && <>
          <label htmlFor="analysis-transcript">Transcript</label>
          <textarea id="analysis-transcript" rows={8} value={transcript} disabled={pending || readingFile} onChange={(event) => { setTranscript(event.target.value); setFileName(''); setError('') }} />
          <label htmlFor="analysis-file">Or load a UTF-8 .txt, .srt or .vtt file</label>
          <input id="analysis-file" type="file" accept=".txt,.srt,.vtt,text/plain" disabled={pending || readingFile} onChange={loadFile} />
          <p>{fileName ? 'Loaded ' + fileName + '. ' : ''}Maximum transcript size is 1,000,000 bytes.</p>
          <button type="button" className="button secondary" disabled={pending || readingFile} onClick={() => {
            setManual(false)
            setCaptionError('')
            setTranscript('')
            setFileName('')
            setError('')
          }}>Use automatic captions</button>
        </>}
        <label>Processing <select disabled={pending} value={engine} onChange={e=>{setEngine(e.target.value);setMode('Quick')}}>
          <option value="local">Local extracts</option><option value="groq">Groq AI</option></select></label>
        <label>Format <select disabled={pending} value={mode} onChange={e=>setMode(e.target.value)}>
          {(engine==='local'?['Quick','Detailed']:['Quick','Detailed','Beginner','Notes']).map(m=><option key={m}>{m}</option>)}</select></label>
        {engine==='groq'?<><label>Language <select disabled={pending} value={language} onChange={e=>setLanguage(e.target.value)}>
          {['English','Hindi','Hinglish'].map(l=><option key={l}>{l}</option>)}</select></label>
          <p>Sends the transcript to Groq. Requires server credentials.</p></>:<p>Uses original excerpts in the source language. No AI key needed.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {pending && <p role="status">{phase}</p>}
        {limited && !pending && <p role="status">
          Groq rate limit reached. {remaining > 0 ? 'Wait before retrying.' : 'You can retry.'}
          {transcript && ' Your transcript is ready.'} Local highlights use original excerpts in the video language.
        </p>}
        <button type="submit" className="button primary" disabled={pending || readingFile || (limited && remaining > 0)}>
          {pending ? 'Analyzing…' : limited && remaining ? 'Retry in ' + remaining + 's' : 'Analyze video'}
        </button>
        {limited && transcript && <button type="submit" value="local" className="button secondary" disabled={pending || readingFile}>
          Open local highlights
        </button>}
      </form>
      <Link className="inline-link" to="/workspace">Open demo</Link>
    </main>
  </>
}
