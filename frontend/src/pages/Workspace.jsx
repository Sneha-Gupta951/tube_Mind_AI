import { Link, useSearchParams } from 'react-router-dom'
import Dashboard from '../components/Dashboard.jsx'

export default function Workspace() {
  const [params] = useSearchParams()
  const video = params.get('video')
  const validVideo = video && /^[A-Za-z0-9_-]{11}$/.test(video)
  return <main className="workspace-shell">
    <header className="workspace-heading"><div><h1>Sample workspace</h1>
      <p>Explore a sample summary, transcript and study notes.</p></div>
      {validVideo && <a className="button secondary" href={'https://www.youtube.com/watch?v=' + video}>View submitted video</a>}
      <Link className="button secondary" to="/">Back to home</Link>
    </header>
    <Dashboard />
  </main>
}
