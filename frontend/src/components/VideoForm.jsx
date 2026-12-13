import { useId, useState } from 'react'
import { ArrowRight, Link2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { exampleUrl } from '../data/sample.js'
import { parseYouTubeUrl } from '../utils/youtube.js'

export default function VideoForm() {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const id = useId()
  const navigate = useNavigate()

  function submit(event) {
    event.preventDefault()
    const video = parseYouTubeUrl(value)
    if (!video) {
      setError('Enter a valid HTTPS YouTube video link.')
      return
    }
    navigate('/new?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + video))
  }

  return <form className="video-form" onSubmit={submit} noValidate>
    <div className="url-box">
      <Link2 size={19} aria-hidden="true" />
      <label className="sr-only" htmlFor={id}>YouTube video URL</label>
      <input id={id} value={value} onChange={(event) => { setValue(event.target.value); setError('') }}
        type="url" placeholder="Paste a YouTube video URL…" aria-invalid={Boolean(error)}
        aria-describedby={error ? id + '-error' : undefined} />
      <button className="button primary" type="submit">Analyze video <ArrowRight size={16} /></button>
    </div>
    {error && <p id={id + '-error'} className="error" role="alert">{error}</p>}
    <button className="text-button" type="button" onClick={() => { setValue(exampleUrl); setError(''); document.getElementById(id)?.focus() }}>Use an example link <ArrowRight size={13} /></button>
  </form>
}
