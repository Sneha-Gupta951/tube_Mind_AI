import { saveLesson } from '../cloud.js'
import Brand from '../components/Brand.jsx'
import { BookOpen, Bookmark, ExternalLink, Library, MessageCircle, Network, NotebookPen, Plus, Search, Sparkles } from 'lucide-react'
import './workspace.css'
import { Link } from 'react-router-dom'

import Revision from './Revision.jsx'
import Study from './Study.jsx'
import {useState} from 'react'
import {analyzeTranscript} from '../utils/analysisApi.js'
const time = s => Math.floor(s/60)+':'+String(s%60).padStart(2,'0')

function Insight({ insight, jump, segments }) {
  return <div className="analysis-insight">
    <p>{insight.text}</p>
    <div className="analysis-sources" aria-label="Source segments">
      {[...new Set(insight.source_ids)].map(id => {
        const start = segments[id - 1]?.start
        return <a key={id} onClick={event => { event.preventDefault(); jump(id) }} href={'#source-' + id}>
          {start == null ? 'Segment ' + id : time(start)}
        </a>
      })}
    </div>
  </div>
}

export default function AnalysisResult({ result,update,user }) {
  const [tab, setTab] = useState('Summary')
  const [active, setActive] = useState(null)
  const [message,setMessage]=useState('')
  const [saving, setSaving] = useState(false)
  async function save() {
    setSaving(true)
    setMessage('')
    try {
      await saveLesson(user, { ...result, chat })
      setMessage(user ? 'Saved to your account' : 'Saved on this browser')
    } catch {
      setMessage('Save failed. Try again or export your notes.')
    } finally {
      setSaving(false)
    }
  }
  function download(){
    const lines=['# '+(result.title||result.video_id),'https://youtu.be/'+result.video_id,result.summary.text,'## Takeaways',...result.takeaways.map(t=>'- '+t.text+' ['+t.source_ids.join(', ')+']'),'## Notes',result.notes||'','## Sources',...result.segments.map(s=>'['+s.id+'] '+(s.start==null?'':time(s.start)+' ')+s.text)]
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([lines.join('\n\n')],{type:'text/markdown'}))
    a.download=result.video_id+'.md'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  const [play,seek]=useState(null)
  const [search,filter]=useState('')
  const [chat,setChat]=useState(result?.chat || [])
  const [busy,wait]=useState(false)
  function jump(id){
    filter('')
    setActive(id)
    const start=result.segments[id-1]?.start
    if (start != null) {
      seek(previous => ({ start, revision: (previous?.revision || 0) + 1 }))
    }
    requestAnimationFrame(() => {
      const row = document.getElementById('source-' + id)
      const list = row?.parentElement
      if (list) list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top
      const target = start == null ? document.getElementById('source-' + id) : document.querySelector('.player')
      target?.scrollIntoView({ block: 'center' })
    })
  }
  async function ask(e){
    e.preventDefault()
    const question=e.target.question.value.trim()
    if(!question||busy)return
    e.target.reset()
    wait(true)
    try {
      const {engine,language,transcript,video_id}=result
      const {answer}=await analyzeTranscript({engine,language,question,transcript,video_url:'https://youtu.be/'+video_id},AbortSignal.timeout(90000))
      setChat(old=>[{question,answer},...old])
    }catch(err){setChat(old=>[{question,error:err.message},...old])}
    finally{wait(false)}
  }
  if (!result) return <main className="container standalone">
    <h1>No analysis available</h1><p>Open a saved analysis from your library.</p>
    <Link className="inline-link" to="/library">Library</Link> · <Link className="inline-link" to="/new">Start a new analysis</Link>
  </main>


  const tabs = [
    ['Summary', Sparkles], ['Chat', MessageCircle], ['Notes', NotebookPen],
    ['Study', BookOpen], ['Mind map', Network]
  ]
  const matches = result.segments.filter(segment => segment.text.toLowerCase().includes(search.toLowerCase()))
  const changeTab = name => {
    setTab(name)
    document.querySelector('.panel-body')?.scrollTo(0, 0)
  }

  return <main className="desk">
    <header className="desk-bar">
      <Brand />
      <Link to="/library"><Library size={16}/> Library</Link>
      <Link to="/new" className="button primary"><Plus size={16}/> New analysis</Link>
    </header>
    <div className="desk-grid">
      <aside className="watch">
        <iframe key={play?.revision} title="Video player" className="player" allow="autoplay; fullscreen" src={'https://www.youtube-nocookie.com/embed/'+result.video_id+(play?'?autoplay=1&start='+play.start:'')}/>

        <div className="transcript-head">
          <h2>Transcript</h2>
          <span>{matches.length} segments</span>
          <a target="_blank" rel="noreferrer" href={'https://www.youtube.com/watch?v='+result.video_id}>
            YouTube <ExternalLink size={13}/>
          </a>
        </div>
        <label className="find"><Search size={16}/>
          <input type="search" aria-label="Search transcript" placeholder="Search transcript…" value={search} onChange={e=>filter(e.target.value)}/>
        </label>
        <div className="cue-list">
          {!matches.length && <p>No matching lines.</p>}
          {matches.map(({id,text,start}) => <article key={id} id={'source-'+id} className={'source-segment'+(active===id?' current':'')}>
            {start == null ? <span>#{id}</span> : <button onClick={()=>jump(id)}>{time(start)}</button>}
            <p>{text}</p>
          </article>)}
        </div>
      </aside>
      <section className="tools">
        <div className="tools-head">
          <h1>{result.title || result.revision?.subject || 'Video workspace'}</h1>
          <button className="button secondary" disabled={saving} onClick={save}><Bookmark size={15}/>Save to library</button>
        </div>
        {message && <p role="status">{message}</p>}
        <nav aria-label="Workspace tools" className="tools-tabs">
          {tabs.map(([name,Icon]) => <button key={name} aria-pressed={tab===name}
            onClick={()=>changeTab(name)}><Icon size={16}/>{name}</button>)}
        </nav>
        <div className="panel-body">
          <div hidden={tab!=='Summary'}>
        <h2>{result.engine==='local'?'Local highlights':'AI summary'} · {result.mode}</h2>
        <Insight segments={result.segments} jump={jump} insight={result.summary} />
        <h2>Key takeaways</h2>
        <ul>{result.takeaways.map((insight, index) => <li key={index}><Insight segments={result.segments} jump={jump} insight={insight} /></li>)}</ul>

            {result.sampled && <small>Summary based on excerpts. Chat searches the full transcript.</small>}
          </div>
          <div hidden={tab!=='Chat'}>
        <h2>Ask this video</h2>
        <p>{result.engine==='local'?'Shows a transcript excerpt with a related meaning.':'Groq answers using relevant passages from the transcript.'}</p>
        <form className="analysis-form" onSubmit={ask}><input aria-label="Question" name="question" required maxLength={500} placeholder="Ask about a concept…"/><button className="button primary" disabled={busy}>{busy?'Searching…':'Ask'}</button></form>
        {chat.map(({question,answer,error},i)=><article key={i}><strong>{question}</strong>{answer?<Insight segments={result.segments} jump={jump} insight={answer}/>:<p>{error||'No matching evidence found.'}</p>}</article>)}

          </div>
          <div hidden={tab!=='Notes'}>
        <h2>My notes</h2>
        <div className="analysis-form">
          <input aria-label="Lesson title" placeholder="Lesson title" value={result.title||''} onChange={e=>{update({...result,title:e.target.value});setMessage('Unsaved changes')}}/>
          <textarea rows={5} aria-label="Notes" placeholder="Write a takeaway…" value={result.notes||''} onChange={e=>{update({...result,notes:e.target.value});setMessage('Unsaved changes')}}/>

              <button className="button secondary" onClick={download}>Export Markdown</button>
            </div>
          </div>
          <div hidden={tab!=='Study'}>
            <Study result={result} update={update} jump={jump} time={time}/>
          </div>
          <div hidden={!['Mind map','Notes'].includes(tab)} className="revision-panel">
            <Revision result={result} update={update} jump={jump} time={time}/>
          </div>
        </div>
      </section>
    </div>
  </main>
}
