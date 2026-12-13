import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { cloud, loadLessons, removeLesson } from '../cloud.js'

export default function Library({ open, user }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    loadLessons(user).then(rows => {
      if (active) setItems(rows)
    }).catch(() => {
      if (active) setError('Could not load your library. Refresh to retry.')
    })
    return () => { active = false }
  }, [user?.id])

  async function remove(item) {
    if (!window.confirm('Delete this saved lesson and notes?')) return
    try {
      await removeLesson(user, item.key)
      setItems(rows => rows.filter(row => row.key !== item.key))
      open(current => current?.key === item.key ? null : current)
    } catch {
      setError('Could not delete this lesson. Try again.')
    }
  }

  async function signOut() {
    const { error } = await cloud.auth.signOut({ scope: 'local' })
    if (error) setError(error.message)
  }

  return <main className="container standalone">
    <Link className="inline-link" to="/">TubeMind AI</Link>
    <h1>Library</h1>
    {user ? <>
      <p>Private library · {user.email}</p>
      <button className="button secondary" onClick={signOut}>Sign out</button>
    </> : <>
      <p>Guest lessons are saved in this browser.</p>
      <Link className="inline-link" to="/login">{cloud ? 'Sign in or create account' : 'Cloud account setup'}</Link>
    </>}
    {error && <p role="alert">{error}</p>}
    {!items && !error && <p>Loading lessons…</p>}
    {items?.length === 0 && <p>No saved lessons yet.</p>}
    {items?.map(item => <article className="lesson" key={item.key}>
      <h2>{item.title || item.revision?.subject || item.video_id}</h2>
      <small>{new Date(item.saved).toLocaleString()}</small>
      <p>{item.summary.text.slice(0,160)}</p>
      <Link className="button secondary" to="/workspace/result" onClick={() => open(item)}>Open lesson</Link>
      <button className="button secondary" onClick={() => remove(item)}>Delete</button>
    </article>)}
    <Link className="button primary" to="/new">New analysis</Link>
  </main>
}
