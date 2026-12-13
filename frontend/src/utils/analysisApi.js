import { cloud } from '../cloud.js'

export const MAX_TRANSCRIPT_BYTES = 1_000_000

export async function analyzeTranscript(input, signal, path = input.question ? '/api/v1/ask' : '/api/v1/analyses') {
  const base = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')
  const headers = { 'Content-Type': 'application/json' }
  if (import.meta.env.VITE_REQUIRE_AUTH === 'true') {
    if (!cloud || !base.startsWith('https://')) throw new Error('Deployment settings are incomplete.')
    const { data } = await cloud.auth.getSession()
    if (!data.session) throw new Error('Sign in to continue.')
    headers.Authorization = 'Bearer ' + data.session.access_token
  }
  const response = await fetch(base + path, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
    signal,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const error = new Error(typeof body?.detail === 'string' ? body.detail : 'Analysis failed. Please try again.')
    error.status = response.status
    error.retrySeconds = Number(response.headers.get('Retry-After')) || 0
    if (response.status === 429 && error.retrySeconds > 0) {
      error.message = 'Groq rate limit reached. Retry in ' + error.retrySeconds + ' seconds.'
    }
    throw error
  }
  return response.json()
}
