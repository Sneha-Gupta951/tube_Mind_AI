const hosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'])
const videoId = /^[A-Za-z0-9_-]{11}$/

export function parseYouTubeUrl(input) {
  let url
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || !hosts.has(url.hostname) || url.username || url.password || url.port) return null

  const path = url.pathname.replace(/\/$/, '')
  const [, kind, id] = path.split('/')
  let candidate
  if (url.hostname === 'youtu.be') {
    if (path === '/' + kind) candidate = kind
  } else if (path === '/watch') {
    candidate = url.searchParams.get('v')
  } else if (['shorts', 'embed', 'live'].includes(kind) && path === '/' + kind + '/' + id) {
    candidate = id
  }
  return typeof candidate === 'string' && videoId.test(candidate) ? candidate : null
}
