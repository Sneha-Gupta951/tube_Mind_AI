import { useEffect, useState } from 'react'
import { Navigate, Link, Route, Routes, useLocation } from 'react-router-dom'
import Account from './pages/Account.jsx'
import { cloud } from './cloud.js'
import Library from './pages/Library.jsx'
import Landing from './pages/Landing.jsx'
import Workspace from './pages/Workspace.jsx'
import NewAnalysis from './pages/NewAnalysis.jsx'
import AnalysisResult from './pages/AnalysisResult.jsx'

export default function App() {
  const { pathname, hash } = useLocation()
  const [user, setUser] = useState(cloud ? undefined : null)
  useEffect(() => {
    if (!cloud) return
    const { data } = cloud.auth.onAuthStateChange((event, session) => setUser(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    const anchor = document.getElementById(hash.slice(1))
    if (anchor) anchor.scrollIntoView()
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash])
  if (user === undefined) return <main className="container standalone">Loading account…</main>
  return <SessionRoutes key={user?.id || 'guest'} user={user}/>
}

function SessionRoutes({ user }) {
  const [result, setResult] = useState(null)
  return <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/workspace" element={<Workspace />} />
    <Route path="/login" element={<Account user={user}/>} />
    <Route path="/library" element={<Library user={user} open={setResult}/>} />
    <Route path="/new" element={import.meta.env.VITE_REQUIRE_AUTH === "true" && !user ? <Navigate to="/login" replace/> : <NewAnalysis onResult={setResult} />} />
    <Route path="/workspace/result" element={<AnalysisResult user={user} key={result?.key} result={result} update={setResult} />} />
    <Route path="*" element={<main className="container standalone"><h1>Page unavailable</h1><Link to="/">Back to TubeMind</Link></main>} />
  </Routes>
}
