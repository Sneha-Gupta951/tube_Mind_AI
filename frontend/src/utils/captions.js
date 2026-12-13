export async function fetchWithRetry(fetchTrack, signal, onRetry, delay = 1500) {
  try {
    return await fetchTrack()
  } catch (error) {
    const transient = error instanceof TypeError || error.name === 'TimeoutError' ||
      [408, 500, 502, 503, 504].includes(error.status)
    if (!transient || signal.aborted) throw error
    onRetry()
    await new Promise(resolve => setTimeout(resolve, delay))
    signal.throwIfAborted()
    return fetchTrack()
  }
}

export function captionMessage(error) {
  switch (error.status) {
    case 410:
    case 424: return error.message
    case 404: return 'No captions were found for this video. Try another video with captions.'
    case 413: return 'These captions are too long. Try a shorter video or add an excerpt.'
    case 429: return 'Too many caption requests. Please try again later.'
    default: return 'Could not retrieve captions from YouTube after retrying. Check the link or try another public video with captions.'
  }
}
