import { useState } from 'react'
import { analyzeTranscript } from '../utils/analysisApi.js'

export default function Revision({ result, update, jump, time }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selected, select] = useState(null)
  const notes = result.revision

  async function generate() {
    setBusy(true)
    setError('')
    try {
      const revision = await analyzeTranscript({
        video_url: 'https://youtu.be/' + result.video_id,
        transcript: result.transcript,
        language: result.language || 'English'
      }, AbortSignal.timeout(60000), '/api/v1/revision')
      update(current => current?.key === result.key ? { ...current, revision } : current)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  if (!notes) return <div className="lesson">
    <h2>Revision notes</h2>
    <p>Groq uses transcript excerpts to build a concept map and printable notes.</p>
    <button className="button primary" disabled={busy} onClick={generate}>
      {busy ? 'Preparing notes…' : 'Generate notes and mind map'}
    </button>
    {error && <p role="alert">{error}</p>}
  </div>

  const video = 'https://www.youtube.com/watch?v=' + result.video_id
  return <div className="lesson revision">
    <h2>{notes.subject}</h2>
    <div className="revision-actions">
      <button className="button secondary" onClick={() => window.print()}>Print / Save PDF</button>
      <p>Choose Save as PDF in the print dialog. Save to library to revisit these notes.</p>
    </div>
    <h3>Mind map</h3>
    <div className="concept-tree">
      <button onClick={() => select(null)} aria-pressed={selected === null}>All topics</button>
      <div className="branches">
        {notes.topics.map((topic, i) => <div className="branch" key={i}>
          <button aria-pressed={i === selected} onClick={() => select(selected === i ? null : i)}>
            {topic.title}
          </button>
          <ul hidden={i !== selected}>{topic.key_points.map((point,j) => <li key={j}>{point}</li>)}</ul>
        </div>)}
      </div>
    </div>
    <h3>Study notes</h3>
    {notes.topics.map((topic, i) => {
      const start = result.segments[topic.source_id - 1].start
      return <article key={i} className={selected !== null && selected !== i ? 'filtered-topic' : ''}>
        <h4>{topic.title}</h4>
        <p>{topic.explanation}</p>
        <ul>{topic.key_points.map((point,j) => <li key={j}>{point}</li>)}</ul>
        <a href={start == null ? video : video + '&t=' + start + 's'}
          onClick={event => { event.preventDefault(); jump(topic.source_id) }}>
          {start == null ? 'Segment ' + topic.source_id : 'Watch ' + time(start)}
        </a>
      </article>
    })}
    <div className="print-extra">
      {result.notes && <><h3>My notes</h3><p>{result.notes}</p></>}
      <a href={video}>{video}</a>
    </div>
  </div>
}
