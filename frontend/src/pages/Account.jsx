import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { cloud } from '../cloud.js'
import Brand from '../components/Brand.jsx'

export default function Account({ user }) {
  const [signup, setSignup] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  if (user) return <Navigate replace to="/library" />

  async function authenticate(event) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    try {
      const credentials = { email: values.get('email').trim(), password: values.get('password') }
      const { data, error } = signup
        ? await cloud.auth.signUp({ ...credentials, options: { emailRedirectTo: location.origin + '/login' } })
        : await cloud.auth.signInWithPassword(credentials)
      if (error) throw error
      if (!data.session) setMessage('Check your email to confirm your account.')
    } catch (error) {
      if (error.code === 'over_email_send_rate_limit' || /email rate limit exceeded/i.test(error.message)) {
        setMessage('Email limit reached. Check Inbox and Spam for an earlier confirmation. If confirmed, sign in. Otherwise wait an hour before retrying. Default Supabase email delivery only supports project team addresses.')
      } else if (error.code === 'email_not_confirmed') {
        setMessage('Confirm your email first. Check Inbox and Spam, then sign in.')
      } else {
        setMessage(error.message)
      }
    } finally {
      setBusy(false)
    }
  }

  return <main className="container standalone">
    <Brand/>
    <h1>{signup ? 'Create account' : 'Sign in'}</h1>
    {cloud ? <form className="analysis-form" onSubmit={authenticate}>
      <label>Email<input name="email" type="email" autoComplete="email" required/></label>
      <label>Password<input name="password" type="password" minLength={6}
        autoComplete={signup ? 'new-password' : 'current-password'} required/></label>
      <button disabled={busy} className="button primary">{signup ? 'Create account' : 'Sign in'}</button>
      <button disabled={busy} className="button secondary" type="button"
        onClick={() => { setSignup(!signup); setMessage('') }}>{signup ? 'Sign in with existing account' : 'Sign up'}</button>
      <p role="status">{message}</p>
    </form> : <p>Cloud accounts require Supabase setup. Your browser library is available.</p>}
    <Link className="inline-link" to="/library">Back to library</Link>
  </main>
}
