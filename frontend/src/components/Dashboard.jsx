import { useState } from 'react'
import { AudioLines, BookOpen, ChevronLeft, ChevronRight, CircleHelp, Clock3, FileText, LayoutDashboard, MessageSquare, PanelLeftClose, PanelLeftOpen, Plus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import Brand from './Brand.jsx'
import { sample } from '../data/sample.js'

const sections = [
  { name: 'Summary', icon: FileText },
  { name: 'Transcript', icon: AudioLines },
  { name: 'AI chat preview', icon: MessageSquare },
  { name: 'Study notes', icon: BookOpen },
]

export default function Dashboard({ preview = false }) {
  const [collapsed, setCollapsed] = useState(false)
  const [section, setSection] = useState('Summary')
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const entries = sample.transcript.map((item, index) => ({ ...item, index }))
  const filtered = entries.filter(({ text, title }) => (title + ' ' + text).toLowerCase().includes(query.trim().toLowerCase()))
  const CollapseIcon = collapsed ? PanelLeftOpen : PanelLeftClose

  return <div className={'dashboard' + (collapsed ? ' collapsed' : '') + (preview ? ' dashboard-preview' : '')}>
    <aside className="workspace-sidebar" aria-label="Workspace navigation">
      <div className="sidebar-header"><Brand />{!preview && <button className="icon-button" title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}><CollapseIcon size={17} /></button>}</div>
      {!collapsed && <><Link to="/new" className="sidebar-link sidebar-new"><Plus size={15} /> New analysis</Link>
      <Link to="/workspace" className="sidebar-link current"><LayoutDashboard size={15} /> Overview</Link>
      <div className="sidebar-bottom"><Link className="sidebar-link" to="/#how"><CircleHelp size={15} /> How it works</Link></div></>}
    </aside>
    <div className="video-column">
      <div className="workspace-path"><span>Workspace</span><ChevronRight size={13} /> <strong>Video overview</strong></div>
      <div className="video-card"><span className="sample-label">SAMPLE LESSON</span>
        <div className="lesson-art" aria-hidden="true"><div className="lesson-slide">
          <strong>How active recall works</strong>
          <div><span>Recall</span><ChevronRight size={14} /><span>Check</span><ChevronRight size={14} /><span>Repeat</span></div>
        </div></div><span className="duration">{sample.duration}</span></div>
      <h2>{sample.title}</h2><p className="metadata">{sample.channel} <span>·</span> English</p>
      <div className="moments-heading"><Clock3 size={15} /> Key moments</div>
      {entries.map((item) => <button key={item.time} className={'moment' + (active === item.index ? ' selected' : '')} onClick={() => { setActive(item.index); setQuery(''); setSection('Transcript') }}>
        <time>{item.time}</time><span>{item.title}</span><ChevronRight size={14} />
      </button>)}
    </div>
    <section className="insight-column" aria-label="Sample learning resources">
      <nav className="workspace-tabs" aria-label="Preview sections">{sections.map(({ name, icon: Icon }) => <button type="button" key={name} aria-pressed={section === name} onClick={() => setSection(name)}><Icon size={14} />{name}</button>)}</nav>
      {section === 'Summary' && <><h3>Video overview</h3><p>{sample.overview}</p><h3>Key takeaways</h3><ul className="takeaways">{entries.map((item) => <li key={item.time}>{item.title}</li>)}</ul></>}
      {section === 'Transcript' && <><label className="transcript-search"><Search size={15} /><input aria-label="Search transcript" placeholder="Search transcript" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      {filtered.length === 0 && <p>No matching segments.</p>}
      {filtered.map((item) => <div key={item.time} className={'segment' + (active === item.index ? ' selected' : '')}><time>{item.time}</time><p>{item.text}</p></div>)}</>}
      {section === 'AI chat preview' && <><h3>How can I tell what I actually remember?</h3>
      <p>Set your notes aside and explain the main idea from memory. Then check what you missed against the source.</p>
      <button className="text-button" onClick={() => { setActive(1); setQuery(''); setSection('Transcript') }}>View sample source <time>02:14</time><ChevronRight size={13} /></button></>}
      {section === 'Study notes' && <><h3>Revision notes</h3><p>Test recall first. Check your understanding against the source, then schedule another review.</p>
      <div className="review-step"><button className="icon-button" aria-label="Previous note" disabled={active === 0} onClick={() => setActive(active - 1)}><ChevronLeft size={16} /></button>
      <time>{entries[active].time}</time><button className="icon-button" aria-label="Next note" disabled={active === entries.length - 1} onClick={() => setActive(active + 1)}><ChevronRight size={16} /></button></div><p>{entries[active].text}</p></>}
      <div className="preview-disclaimer"><MessageSquare size={14} /> Sample content for the workspace preview</div>
    </section>
  </div>
}
